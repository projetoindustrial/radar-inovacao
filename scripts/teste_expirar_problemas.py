#!/usr/bin/env python3
"""Testes de scripts/estatico.py e scripts/expirar_problemas.py (sem rede).
Uso: python3 scripts/teste_expirar_problemas.py"""
import copy, datetime, json, pathlib, re, shutil, subprocess, sys, tempfile

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI.parent
sys.path.insert(0, str(AQUI))
import estatico as E

D = datetime.date.fromisoformat


def item(id_, situacao="Aberto", prazo="2026-12-17", **kw):
    o = {"id": id_, "t": f"Título {id_}", "m": "Macro", "situacao": situacao, "origem": None, "a": "Alta", "l": None, "prazo": prazo}
    o.update(kw)
    return o


def invariantes(dados, html):
    """O mesmo que validar_dados.py (repositório privado) confere entre data.json e a lista estática."""
    ids = [i["id"] for i in dados["itens"]]
    assert sorted(re.findall(r'<article class="row">.*?<span>(P-\d+|[A-Z]+-\d+)</span>', html)) == sorted(ids)
    assert f'<div class="counter">{len(ids)} problemas</div>' in html
    ab = sum(i["situacao"] in E.SITUACOES_ABERTAS for i in dados["itens"])
    assert f"{len(ids)} problemas mapeados: {ab} abertos ou em andamento" in html


def main():
    # 1) regra de encerramento
    itens = [item("A"), item("B", prazo="2026-12-18"), item("C", prazo=None), item("D", "Em andamento"),
             item("E", "Encerrada"), item("F", "Resolvido"), item("G", prazo="breve"), item("H", prazo=""),
             item("I", situacao=None, origem="Demanda")]
    antes = copy.deepcopy(itens)
    feitos = E.expirar_problemas(itens, D("2026-12-18"))
    assert feitos == [("A", "2026-12-17")], feitos                      # B vence no dia seguinte; C..I não se tocam
    assert itens[0]["situacao"] == "Encerrada" and [i for i in itens[1:]] == antes[1:]
    assert E.expirar_problemas(itens, D("2026-12-19")) == [("B", "2026-12-18")]   # um dia depois, B
    assert E.expirar_problemas(itens, D("2030-01-01")) == []                      # idempotente
    assert E.expirar_problemas([item("A")], D("2026-12-17")) == []                # no dia do prazo ainda está aberto

    # 2) CONTRATO com o build do repositório privado: gerar de novo os dados atuais reproduz o index.html
    real_d = json.loads((RAIZ / "data.json").read_text(encoding="utf-8"))
    real_h = (RAIZ / "index.html").read_text(encoding="utf-8")
    assert E.dumps_data(real_d) == (RAIZ / "data.json").read_text(encoding="utf-8"), "formato do data.json mudou"
    assert E.renderizar(real_h, real_d["itens"], E.rev_de(real_d), real_d["gerado_em"]) == real_h, \
        "a lista estática do index.html não bate com o que build_site.py gera (alguém editou à mão?)"
    assert E.rev_de({"fonte": "Lista de Problemas rev8.9"}) == "rev8.9" and E.rev_de({}) == "rev?"

    # 3) rotina de ponta a ponta, em cópia
    with tempfile.TemporaryDirectory() as t:
        t = pathlib.Path(t)
        for n in ("data.json", "index.html"): shutil.copy(RAIZ / n, t / n)
        run = lambda *a: subprocess.run([sys.executable, str(AQUI / "expirar_problemas.py"), "--data", str(t / "data.json"),
                                         "--index", str(t / "index.html"), *a], capture_output=True, text=True)
        r = run("--hoje", "2000-01-01")
        assert r.returncode == 0 and (t / "data.json").read_text(encoding="utf-8") == json.dumps(real_d, ensure_ascii=False, separators=(",", ":")) \
            and (t / "index.html").read_text(encoding="utf-8") == real_h, "sem o que encerrar nada pode mudar"
        r = run("--hoje", "2099-01-01", "--simular")
        assert r.returncode == 0 and (t / "index.html").read_text(encoding="utf-8") == real_h, "simular não grava"
        r = run("--hoje", "2099-01-01"); assert r.returncode == 0, r.stderr
        novo = json.loads((t / "data.json").read_text(encoding="utf-8")); h = (t / "index.html").read_text(encoding="utf-8")
        assert novo["gerado_em"] == "01/01/2099" and novo["fonte"] == real_d["fonte"] and novo["versao"] == real_d["versao"]
        for a, b in zip(real_d["itens"], novo["itens"]):
            deve = a["situacao"] == "Aberto" and a.get("prazo")
            assert (b["situacao"] == "Encerrada") == (a["situacao"] == "Encerrada" or bool(deve)), a["id"]
            assert {k: v for k, v in a.items() if k != "situacao"} == {k: v for k, v in b.items() if k != "situacao"}
        invariantes(novo, h)
        assert "Dados da rev8.9, gerados em 01/01/2099." in h
        antes_ab = sum(i["situacao"] in E.SITUACOES_ABERTAS for i in real_d["itens"])
        depois_ab = sum(i["situacao"] in E.SITUACOES_ABERTAS for i in novo["itens"])
        assert depois_ab < antes_ab, (antes_ab, depois_ab)
    print("OK: todos os testes passaram")


if __name__ == "__main__":
    main()
