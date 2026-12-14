#!/usr/bin/env python3
"""Testes de scripts/expirar_oportunidades.py (sem rede). Uso: python3 scripts/teste_expirar_oportunidades.py"""
import copy, datetime, json, pathlib, subprocess, sys, tempfile

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI.parent
sys.path.insert(0, str(AQUI))
import expirar_oportunidades as E

D = datetime.date.fromisoformat


def item(id_, status="open", deadline="2026-12-10", **kw):
    o = {"id": id_, "status": status, "statusLabel": "Aberto", "deadline": deadline,
         "deadlineLabel": "10/12/2026 — pré-propostas", "verifiedAt": "2026-12-01"}
    o.update(kw)
    return o


def main():
    # 1) vencido vira historical; só mexe nos campos previstos
    d = {"opportunities": [item("A")]}
    antes = copy.deepcopy(d["opportunities"][0])
    feitos = E.expirar(d, D("2026-12-11"))
    o = d["opportunities"][0]
    assert feitos == [("A", "2026-12-10")], feitos
    assert o["status"] == "historical" and o["statusLabel"] == "Prazo encerrado em 10/12/2026", o
    assert o["deadlineLabel"] == "10/12/2026 — pré-propostas — encerrado", o["deadlineLabel"]
    assert o["encerradoAutomaticamente"] == "2026-12-11"
    assert o["verifiedAt"] == antes["verifiedAt"], "a conferência é humana: verifiedAt não muda"
    assert {k for k in o if o[k] != antes.get(k)} == {"status", "statusLabel", "deadlineLabel", "encerradoAutomaticamente"}

    # 2) no dia do prazo ainda está aberto; antes do prazo também
    for hoje in ("2026-12-10", "2026-12-09"):
        d = {"opportunities": [item("A")]}
        assert E.expirar(d, D(hoje)) == [] and d["opportunities"][0]["status"] == "open", hoje

    # 3) o que não deve ser tocado
    nao = [item("sem-prazo", deadline=None), item("sem-chave", deadline=""), item("lixo", deadline="breve"),
           item("futura", status="upcoming"), item("hist", status="historical"), item("fechada", status="closed"),
           item("isenta", autoEncerrar=False, autoEncerrarNota="prazo de aprovação, não de inscrição")]
    d = {"opportunities": copy.deepcopy(nao)}
    assert E.expirar(d, D("2030-01-01")) == [] and d["opportunities"] == nao

    # 4) rótulo que já diz "encerrado" não é duplicado; e a rotina é idempotente
    d = {"opportunities": [item("A", deadlineLabel="10/12/2026 — pré-propostas encerradas"), item("B")]}
    assert [x[0] for x in E.expirar(d, D("2026-12-11"))] == ["A", "B"]
    assert d["opportunities"][0]["deadlineLabel"] == "10/12/2026 — pré-propostas encerradas"
    seg = copy.deepcopy(d)
    assert E.expirar(d, D("2026-12-12")) == [] and d == seg

    # 5) arquivo real: sem nada a encerrar, o arquivo é reescrito byte a byte igual; com tudo vencido, só mexe
    #    em itens abertos com prazo ISO e sem isenção, e o JSON continua válido
    real = (RAIZ / "data" / "oportunidades.json").read_text(encoding="utf-8")
    assert json.dumps(json.loads(real), indent=2, ensure_ascii=False) + "\n" == real, "formato do arquivo mudou"
    with tempfile.TemporaryDirectory() as t:
        f = pathlib.Path(t) / "o.json"; f.write_text(real, encoding="utf-8")
        run = lambda *a: subprocess.run([sys.executable, str(AQUI / "expirar_oportunidades.py"), "--arquivo", str(f), *a],
                                        capture_output=True, text=True)
        r = run("--hoje", "2000-01-01"); assert r.returncode == 0 and f.read_text(encoding="utf-8") == real, r.stdout
        r = run("--hoje", "2099-01-01", "--simular"); assert r.returncode == 0 and f.read_text(encoding="utf-8") == real, "simular não grava"
        r = run("--hoje", "2099-01-01"); assert r.returncode == 0, r.stderr
        novo = json.loads(f.read_text(encoding="utf-8")); velho = json.loads(real)
        for a, b in zip(velho["opportunities"], novo["opportunities"]):
            deve = a["status"] == "open" and a.get("deadline") and a.get("autoEncerrar") is not False
            assert (b["status"] == "historical") == bool(deve or a["status"] == "historical"), a["id"]
            if not deve: assert a == b, a["id"]
        assert novo["schemaVersion"] == velho["schemaVersion"] and novo["lastReviewed"] == velho["lastReviewed"]
    print("OK: todos os testes passaram")


if __name__ == "__main__":
    main()
