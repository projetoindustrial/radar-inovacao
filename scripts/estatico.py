"""Lógica compartilhada do Radar (backlog #399): encerramento dos problemas pelo prazo e geração da lista
estática do index.html. Fica neste repositório e é usada por duas pontas, para aplicarem a mesma regra e
gerarem o mesmo HTML:
  - scripts/expirar_problemas.py (rotina diária deste repositório);
  - site/build_site.py do repositório privado, que importa este módulo de <pasta_do_site>/scripts.
Só biblioteca padrão."""
import datetime, html, json, re

# Só "Aberto" encerra sozinho. "Em andamento" com prazo vencido segue como está (o validador avisa).
SITUACOES_ENCERRAVEIS = {"Aberto"}
SITUACOES_ABERTAS = {"Aberto", "Em andamento"}   # contagem "abertos ou em andamento" do resumo


def br(d):
    return f"{d.day:02d}/{d.month:02d}/{d.year}"


def rev_de(dados):
    m = re.search(r"rev\d+(?:\.\d+)?", dados.get("fonte") or "")
    return m.group(0) if m else "rev?"


def expirar_problemas(itens, hoje):
    """Aberto com prazo (AAAA-MM-DD) anterior a 'hoje' vira Encerrada. Altera no lugar; devolve [(id, prazo)]."""
    feitos = []
    for i in itens:
        if i.get("situacao") not in SITUACOES_ENCERRAVEIS:
            continue
        try:
            prazo = datetime.date.fromisoformat(i.get("prazo") or "")
        except ValueError:
            continue
        if prazo < hoje:
            i["situacao"] = "Encerrada"
            feitos.append((i["id"], i["prazo"]))
    return feitos


def resumo(itens, rev, gerado_em):
    ab = sum(i["situacao"] in SITUACOES_ABERTAS for i in itens)
    alta = sum(i["a"] == "Alta" for i in itens)
    enc = sum(i["situacao"] in ("Encerrada", "Resolvido") for i in itens)
    sem = sum(not i["situacao"] for i in itens)
    return (f"{len(itens)} problemas mapeados: {ab} abertos ou em andamento, {enc} encerrados ou resolvidos e {sem} sem situação informada; {alta} com alta aderência à petroquímica. "
            f"Atualizado em {gerado_em}.")


def renderizar(index_html, itens, rev, gerado_em):
    """Devolve o index.html com a lista estática (<!--SSR-->) e o resumo (<!--ST-->) refeitos a partir dos itens.
    Idêntico ao que o build_site.py do repositório privado sempre gerou."""
    e = html.escape
    rows = "".join(
        f'<article class="row"><b>{e(i["t"])}</b><div class="meta"><span>{e(i["m"] or "")}</span>'
        f'<span>{e(i["situacao"] or i["origem"] or "")}</span>' + ('<span>a confirmar</span>' if i.get("confirmar") else "")
        + f'<span>{i["id"]}</span>'
        + (f'<a href="{e(i["l"])}" rel="noopener noreferrer">fonte</a>' if i["l"] else "") + "</div></article>"
        for i in itens)
    inj = lambda s, tag, body: re.sub(rf"(<!--{tag}-->).*?(<!--/{tag}-->)",
                                      lambda m: m.group(1) + body + m.group(2), s, flags=re.S)
    s = inj(index_html, "SSR", f'<div class="counter">{len(itens)} problemas</div>' + rows)
    return inj(s, "ST", e(resumo(itens, rev, gerado_em)))


def dumps_data(dados):
    """Formato do data.json publicado: compacto, UTF-8, sem quebra de linha final."""
    return json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
