# -*- coding: utf-8 -*-
"""Verificador de links do Radar (backlog #376). Só biblioteca padrão.

Uso: python3 scripts/verificar_links.py [--raiz .] [--saida links_relatorio.md] [--json links_relatorio.json] [--nao-falhar]

Lê os links de data.json (campo `l` de cada problema) e de data/oportunidades.json (campos `url` de cada oportunidade), junta os repetidos e confere
CADA URL UMA VEZ (muitos itens dependem do mesmo documento: um PDF da ANP sozinho sustenta dezenas de problemas). O relatório ordena pelo impacto,
isto é, pelo número de itens afetados.

Estados:
  ok        resposta 2xx (se o endereço final difere do original, aparece em "movidos" para atualizar o link)
  quebrado  404 ou 410 confirmados com GET, ou o domínio não resolve, nas duas tentativas. Só estes fazem o script sair com código 1
  incerto   403/429/5xx, tempo esgotado, erro de TLS ou de conexão: muitos sites bloqueiam robôs ou oscilam; vira aviso, não falha
Roda de segunda no GitHub Actions (.github/workflows/verificar-links.yml); sem rede para o teste (scripts/teste_verificar_links.py)."""
import argparse, concurrent.futures, datetime, json, os, re, socket, ssl, sys, threading, time, urllib.error, urllib.parse, urllib.request

UA = "Mozilla/5.0 (compatible; RadarInovacao-VerificadorDeLinks/1.0; +https://projetoindustrial.github.io/radar-inovacao/)"
UA_NAVEGADOR = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
CAMPOS_URL = {"l", "url"}
POR_SERVIDOR = 2          # no máximo 2 requisições simultâneas por servidor (a plataforma do SENAI concentra dezenas de links)


def _urls(obj, chave=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from _urls(v, k)
    elif isinstance(obj, list):
        for v in obj:
            yield from _urls(v, chave)
    elif isinstance(obj, str) and chave in CAMPOS_URL and re.match(r"https?://", obj.strip()):
        yield obj.strip()


def coletar(raiz):
    """{url: [(arquivo, id do item), ...]}"""
    achados = {}
    def junta(arquivo, itens):
        for i, it in enumerate(itens):
            ident = str(it.get("id") or it.get("title") or it.get("t") or "item %d" % (i + 1))[:60]
            for u in _urls(it):
                achados.setdefault(u, [])
                if (arquivo, ident) not in achados[u]:
                    achados[u].append((arquivo, ident))
    p = os.path.join(raiz, "data.json")
    if os.path.isfile(p):
        junta("data.json", json.load(open(p, encoding="utf-8")).get("itens", []))
    p = os.path.join(raiz, "data", "oportunidades.json")
    if os.path.isfile(p):
        junta("data/oportunidades.json", json.load(open(p, encoding="utf-8")).get("opportunities", []))
    return achados


def normalizar(url):
    """URL com acentos (IRI) vira ASCII percent-encoded, sem codificar de novo o que já está como %XX; host internacional vira punycode.
    Sem isso o urllib estoura UnicodeEncodeError em links como .../remoção-offshore-de-bend-stiffener."""
    p = urllib.parse.urlsplit(url)
    seguros = "/%:@&=+$,;!~*'()-._"
    host = p.hostname or ""
    try:
        host = host.encode("idna").decode("ascii")
    except UnicodeError:
        pass
    netloc = host + (":%d" % p.port if p.port else "")
    return urllib.parse.urlunsplit((p.scheme, netloc, urllib.parse.quote(p.path, safe=seguros), urllib.parse.quote(p.query, safe=seguros + "?"), ""))


def _pedir(url, metodo, timeout, navegador=False):
    cab = {"User-Agent": UA, "Accept": "*/*"}
    if navegador:                                   # alguns portais (ex.: gov.br) respondem diferente a robôs, até com 404
        cab = {"User-Agent": UA_NAVEGADOR, "Accept": "text/html,application/pdf,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5"}
    req = urllib.request.Request(normalizar(url), method=metodo, headers=cab)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.geturl(), ""
    except urllib.error.HTTPError as e:
        return e.code, url, ""
    except urllib.error.URLError as e:
        motivo = e.reason
        if isinstance(motivo, ssl.SSLCertVerificationError):
            return None, url, "TLS: certificado não verificável (comum quando o servidor não envia o certificado intermediário; o navegador costuma abrir)"
        return None, url, ("dns" if isinstance(motivo, socket.gaierror) else "rede: %s" % str(motivo)[:80])
    except (socket.timeout, TimeoutError):
        return None, url, "tempo esgotado"
    except Exception as e:                                   # TLS, reset, URL malformada...
        return None, url, "%s: %s" % (type(e).__name__, str(e)[:80])


def _igual(a, b):
    def norm(u):
        p = urllib.parse.urlsplit(u)
        return (p.netloc.lower().removeprefix("www."), p.path.rstrip("/"), p.query)
    return norm(a) == norm(b)


def checar(url, timeout=25, tentativas=2, pausa=3):
    """Devolve {estado, codigo, final, detalhe}. HEAD primeiro; confirma com GET antes de dar 404/410 como quebrado."""
    ultimo = None
    for t in range(tentativas):
        cod, final, erro = _pedir(url, "HEAD", timeout)
        if cod is None or not (200 <= cod < 300):
            cod, final, erro = _pedir(url, "GET", timeout)            # muitos servidores respondem mal ao HEAD
        if cod is not None and 200 <= cod < 300:
            return {"estado": "ok", "codigo": cod, "final": final, "detalhe": "" if _igual(url, final) else "movido"}
        ultimo = (cod, final, erro)
        if cod in (404, 410):
            c2, f2, _ = _pedir(url, "GET", timeout, navegador=True)           # só vale como quebrado se o navegador também não achar
            if c2 is not None and 200 <= c2 < 300:
                return {"estado": "incerto", "codigo": cod, "final": url, "detalhe": "HTTP %d para o robô, mas abre com User-Agent de navegador (portal barra robôs?): conferir à mão" % cod}
            return {"estado": "quebrado", "codigo": cod, "final": url, "detalhe": "HTTP %d (também com User-Agent de navegador)" % cod}
        if t + 1 < tentativas:
            time.sleep(pausa)
    cod, final, erro = ultimo
    if erro == "dns":
        return {"estado": "quebrado", "codigo": None, "final": url, "detalhe": "domínio não resolve"}
    return {"estado": "incerto", "codigo": cod, "final": url, "detalhe": ("HTTP %d" % cod) if cod else erro}


def verificar(achados, trabalhadores=8, **kw):
    sem = {}
    trava = threading.Lock()
    def um(url):
        host = urllib.parse.urlsplit(url).netloc.lower()
        with trava:
            s = sem.setdefault(host, threading.Semaphore(POR_SERVIDOR))
        with s:
            return url, checar(url, **kw)
    with concurrent.futures.ThreadPoolExecutor(max_workers=trabalhadores) as ex:
        return dict(ex.map(um, list(achados)))


def _cel(x, n=90):
    x = " ".join(str(x).split()).replace("|", "/")
    return x if len(x) <= n else x[: n - 1] + "…"


def relatorio(achados, res):
    por = {"quebrado": [], "incerto": [], "movido": [], "ok": []}
    for u, r in res.items():
        por["movido" if r["estado"] == "ok" and r["detalhe"] == "movido" else r["estado"]].append(u)
    peso = lambda u: (-len(achados[u]), u)
    L = ["# Verificação de links do Radar", "",
         "%s | %d links distintos em %d itens | quebrados: %d | incertos: %d | movidos: %d | ok: %d" % (
             datetime.date.today().isoformat(), len(achados), len({i for v in achados.values() for i in v}),
             len(por["quebrado"]), len(por["incerto"]), len(por["movido"]), len(por["ok"])), ""]
    def tabela(titulo, urls, extra):
        L.extend(["## %s (%d)" % (titulo, len(urls)), ""])
        if not urls:
            L.extend(["Nenhum.", ""]); return
        L.extend(["| itens afetados | link | %s | exemplos |" % extra, "|---|---|---|---|"])
        for u in sorted(urls, key=peso):
            r = res[u]; ex = ", ".join(i for _, i in achados[u][:6]) + (" …" if len(achados[u]) > 6 else "")
            alvo = r["detalhe"] if extra != "para onde foi" else r["final"]
            L.append("| %d | %s | %s | %s |" % (len(achados[u]), _cel(u, 110), _cel(alvo, 80), _cel(ex, 70)))
        L.append("")
    tabela("Quebrados: corrigir ou trocar o link", por["quebrado"], "motivo")
    tabela("Incertos: pode ser bloqueio a robôs ou oscilação; olhar à mão", por["incerto"], "motivo")
    tabela("Movidos: o link responde, mas o endereço final é outro", por["movido"], "para onde foi")
    L.append("_Cada link é conferido uma vez; \"itens afetados\" conta os problemas e oportunidades que dependem dele._\n")
    return "\n".join(L), por


def main(argv=None):
    a = argparse.ArgumentParser()
    a.add_argument("--raiz", default="."); a.add_argument("--saida"); a.add_argument("--json"); a.add_argument("--nao-falhar", action="store_true")
    a.add_argument("--timeout", type=float, default=25); a.add_argument("--tentativas", type=int, default=2); a.add_argument("--pausa", type=float, default=3)
    o = a.parse_args(argv)
    achados = coletar(o.raiz)
    if not achados:
        print("ERRO: nenhum link encontrado em %s (data.json / data/oportunidades.json)" % o.raiz, file=sys.stderr); return 2
    res = verificar(achados, timeout=o.timeout, tentativas=o.tentativas, pausa=o.pausa)
    txt, por = relatorio(achados, res)
    if o.saida: open(o.saida, "w", encoding="utf-8").write(txt)
    else: print(txt)
    if o.json:
        json.dump({"gerado_em": datetime.date.today().isoformat(), "links": [dict(url=u, itens=[i for _, i in achados[u]], **res[u]) for u in sorted(res)]},
                  open(o.json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for u in sorted(por["quebrado"], key=lambda u: (-len(achados[u]), u)):
        print("::error title=Link quebrado (%d itens)::%s | %s" % (len(achados[u]), u, res[u]["detalhe"]))
    for u in sorted(por["incerto"], key=lambda u: (-len(achados[u]), u))[:20]:
        print("::warning title=Link incerto (%d itens)::%s | %s" % (len(achados[u]), u, res[u]["detalhe"]))
    print("resumo: %d quebrados, %d incertos, %d movidos, %d ok" % tuple(len(por[k]) for k in ("quebrado", "incerto", "movido", "ok")))
    return 1 if por["quebrado"] and not o.nao_falhar else 0


if __name__ == "__main__":
    sys.exit(main())
