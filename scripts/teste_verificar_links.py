"""Testes do verificador de links (backlog #376). Sem rede externa: sobe um servidor HTTP local. Uso: python3 scripts/teste_verificar_links.py"""
import contextlib, http.server, io, json, os, socket, sys, tempfile, threading, time, urllib.error
os.environ["no_proxy"] = os.environ["NO_PROXY"] = "127.0.0.1,localhost"          # o servidor local não passa por proxy
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verificar_links as vl
OK = 0
def ok(c, m):
    global OK; assert c, "FALHOU: " + m; OK += 1

HITS = []; FLAKY = {"n": 0}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _r(self, cod, loc=None):
        HITS.append((self.command, self.path)); self.send_response(cod)
        if loc: self.send_header("Location", loc)
        self.send_header("Content-Length", "0"); self.end_headers()
    def do_HEAD(self): self._resp()
    def do_GET(self): self._resp()
    def _resp(self):
        p = self.path
        if p == "/ok": self._r(200)
        elif p == "/head405": self._r(405 if self.command == "HEAD" else 200)
        elif p == "/head404": self._r(404 if self.command == "HEAD" else 200)
        elif p == "/gone": self._r(404)
        elif p == "/soparabot": self._r(200 if "Chrome" in (self.headers.get("User-Agent") or "") else 404)      # 404 só para robô
        elif p == "/remo%C3%A7%C3%A3o-met%C3%A1lica?language=pt_BR": self._r(200)      # o que o servidor recebe do link com acento
        elif p == "/gone410": self._r(410)
        elif p == "/redir": self._r(301, "/ok")
        elif p == "/sembarra": self._r(301, "/sembarra/")
        elif p == "/sembarra/": self._r(200)
        elif p == "/proibido": self._r(403)
        elif p == "/erro503": self._r(503)
        elif p == "/lento": time.sleep(2); self._r(200)
        elif p == "/flaky":
            FLAKY["n"] += 1; self._r(503 if FLAKY["n"] <= 2 else 200)      # falha o HEAD e o GET da 1ª tentativa
        else: self._r(404)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = "http://127.0.0.1:%d" % srv.server_address[1]
c = lambda p, **kw: vl.checar(B + p, timeout=kw.pop("timeout", 3), tentativas=kw.pop("tentativas", 2), pausa=0)

try:
    r = c("/ok");        ok(r["estado"] == "ok" and r["detalhe"] == "", "200 é ok")
    r = c("/head405");   ok(r["estado"] == "ok", "HEAD 405 e GET 200: ok (cai para GET)")
    r = c("/head404");   ok(r["estado"] == "ok", "HEAD 404 e GET 200: ok (404 só vale se o GET confirmar)")
    r = c("/gone");      ok(r["estado"] == "quebrado" and r["codigo"] == 404 and "também com User-Agent de navegador" in r["detalhe"], "404 que o navegador também recebe: quebrado")
    r = c("/soparabot"); ok(r["estado"] == "incerto" and r["codigo"] == 404 and "navegador" in r["detalhe"], "404 só para robô (abre com UA de navegador): incerto, não quebrado")
    r = c("/gone410");   ok(r["estado"] == "quebrado" and r["codigo"] == 410, "410: quebrado")
    r = c("/redir");     ok(r["estado"] == "ok" and r["detalhe"] == "movido" and r["final"].endswith("/ok"), "301 para outro caminho: ok mas movido")
    r = c("/sembarra");  ok(r["estado"] == "ok" and r["detalhe"] == "", "só uma barra final a mais não conta como movido")
    r = c("/proibido");  ok(r["estado"] == "incerto" and r["codigo"] == 403, "403 (bloqueio a robô): incerto, não quebrado")
    r = c("/erro503");   ok(r["estado"] == "incerto" and r["codigo"] == 503, "503: incerto")
    r = c("/lento", timeout=0.5, tentativas=1); ok(r["estado"] == "incerto" and "tempo" in r["detalhe"], "tempo esgotado: incerto")
    FLAKY["n"] = 0; r = c("/flaky", tentativas=2);  ok(r["estado"] == "ok", "falha passageira some na segunda tentativa")
    FLAKY["n"] = 0; r = c("/flaky", tentativas=1);  ok(r["estado"] == "incerto", "com uma tentativa só, a falha passageira fica incerta")
    # links com acento (IRI): normalizados antes de pedir; o que já está como %XX não é codificado de novo
    ok(vl.normalizar("http://h.com/remoção-offshore?language=pt_BR") == "http://h.com/remo%C3%A7%C3%A3o-offshore?language=pt_BR", "acentos viram %XX")
    ok(vl.normalizar("http://h.com/piloto-cont%C3%ADnuo?x=a%20b") == "http://h.com/piloto-cont%C3%ADnuo?x=a%20b", "%XX existente não é codificado de novo")
    ok(vl.normalizar("http://bücher.example:8080/a b") == "http://xn--bcher-kva.example:8080/a%20b", "host internacional vira punycode e a porta é mantida")
    r = c("/remoção-metálica?language=pt_BR"); ok(r["estado"] == "ok", "link com acento é conferido (antes estourava UnicodeEncodeError e ficava incerto)")
    # TLS: certificado não verificável vira incerto com explicação
    import ssl, urllib.request
    abrir = urllib.request.urlopen
    def falha_tls(*a, **k): raise urllib.error.URLError(ssl.SSLCertVerificationError("certificate verify failed: unable to get local issuer certificate"))
    urllib.request.urlopen = falha_tls
    r = vl.checar("https://servidor-sem-intermediario.example/", tentativas=1, pausa=0)
    urllib.request.urlopen = abrir
    ok(r["estado"] == "incerto" and r["detalhe"].startswith("TLS: certificado"), "erro de certificado: incerto, com explicação (não quebrado)")
    # DNS: simulado, para o teste não depender da rede do ambiente
    original = vl._pedir
    vl._pedir = lambda *a, **k: (None, a[0], "dns")
    r = vl.checar("http://nao-existe.invalid/x", tentativas=2, pausa=0); ok(r["estado"] == "quebrado" and "domínio" in r["detalhe"], "domínio que não resolve: quebrado")
    vl._pedir = original

    # coleta, junção por URL e relatório
    raiz = tempfile.mkdtemp(); os.makedirs(raiz + "/data")
    json.dump({"itens": [{"id": "P-1", "l": B + "/gone"}, {"id": "P-2", "l": B + "/gone"}, {"id": "P-3", "l": B + "/gone"}, {"id": "P-4", "l": B + "/ok"},
                         {"id": "P-5", "l": B + "/proibido"}, {"id": "P-6", "l": ""}, {"id": "P-7", "t": "sem link"}]}, open(raiz + "/data.json", "w"))
    json.dump({"opportunities": [{"id": "OP-1", "links": [{"label": "x", "url": B + "/redir"}]}, {"id": "OP-2", "links": [{"url": B + "/gone"}, {"url": B + "/ok"}]}]},
              open(raiz + "/data/oportunidades.json", "w"))
    ach = vl.coletar(raiz)
    ok(len(ach) == 4 and len(ach[B + "/gone"]) == 4, "4 URLs distintas; a quebrada é compartilhada por 4 itens (P-1, P-2, P-3, OP-2)")
    ok(len(ach[B + "/ok"]) == 2 and ("data/oportunidades.json", "OP-2") in ach[B + "/ok"], "links aninhados de oportunidades entram, ligados ao id certo")
    HITS.clear()
    buf = io.StringIO(); saida = raiz + "/rel.md"; js = raiz + "/rel.json"
    with contextlib.redirect_stdout(buf):
        cod = vl.main(["--raiz", raiz, "--saida", saida, "--json", js, "--timeout", "3", "--tentativas", "1", "--pausa", "0"])
    ok(cod == 1, "link quebrado: código de saída 1")
    ok(sum(1 for m, p in HITS if p == "/gone") == 3 and sum(1 for m, p in HITS if p == "/ok") == 2, "cada URL é conferida uma vez, mesmo com 4 itens: /gone faz HEAD, GET e GET de navegador (3, não 12); /ok leva 1 HEAD direto + 1 do redirecionamento de /redir")
    rel = open(saida, encoding="utf-8").read()
    ok("quebrados: 1 | incertos: 1 | movidos: 1 | ok: 1" in rel, "contagens por estado no cabeçalho")
    ok(rel.index("Quebrados") < rel.index("Incertos") < rel.index("Movidos"), "seções na ordem de gravidade")
    ok("| 4 | " + B + "/gone" in rel and "P-1, P-2, P-3, OP-2" in rel, "impacto (4 itens) e exemplos no relatório")
    ok("::error title=Link quebrado (4 itens)::" in buf.getvalue() and "::warning title=Link incerto (1 itens)::" in buf.getvalue(), "anotações de erro e aviso para o Actions")
    dados = json.load(open(js, encoding="utf-8")); ok(len(dados["links"]) == 4 and dados["links"][0]["url"].startswith("http"), "JSON com todos os links")
    with contextlib.redirect_stdout(io.StringIO()):
        ok(vl.main(["--raiz", raiz, "--saida", saida, "--timeout", "3", "--tentativas", "1", "--pausa", "0", "--nao-falhar"]) == 0, "--nao-falhar: código 0")
    # só links bons ou incertos: não falha
    raiz2 = tempfile.mkdtemp(); json.dump({"itens": [{"id": "A", "l": B + "/ok"}, {"id": "B", "l": B + "/proibido"}]}, open(raiz2 + "/data.json", "w"))
    with contextlib.redirect_stdout(io.StringIO()):
        ok(vl.main(["--raiz", raiz2, "--saida", raiz2 + "/r.md", "--timeout", "3", "--tentativas", "1", "--pausa", "0"]) == 0, "só ok e incerto: código 0 (incerto é aviso, não falha)")
    raiz3 = tempfile.mkdtemp()
    with contextlib.redirect_stderr(io.StringIO()): ok(vl.main(["--raiz", raiz3]) == 2, "sem nenhum link: erro de uso (código 2)")
    # o repositório real: coleta funciona e acha os links (sem conferir na rede)
    real = vl.coletar(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    ok(len(real) > 100 and max(len(v) for v in real.values()) >= 10, "data.json e oportunidades.json reais: >100 links distintos, com links compartilhados por muitos itens")
finally:
    srv.shutdown()
print("verificar_links: %d verificações OK" % OK)
