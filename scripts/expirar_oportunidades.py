#!/usr/bin/env python3
"""Encerra, pelo prazo, as oportunidades abertas de data/oportunidades.json (backlog #399).

Regra: status "open" com "deadline" (AAAA-MM-DD) anterior a hoje (America/Sao_Paulo) vira "historical".
Não toca: itens sem "deadline", itens "upcoming", itens já "historical"/"closed" e itens com
"autoEncerrar": false (use para prazos que não são de inscrição; explique em "autoEncerrarNota").
Não altera "verifiedAt": a conferência de prorrogação continua humana e vira exceção registrada.

Prorrogação: edite "deadline" e "deadlineLabel" ANTES do prazo (o item segue aberto). Se o item já foi
encerrado pela rotina, volte "status" para "open", acerte "deadline", os dois rótulos e apague
"encerradoAutomaticamente".

Uso: python3 scripts/expirar_oportunidades.py [--arquivo data/oportunidades.json] [--hoje AAAA-MM-DD] [--simular]
Imprime uma linha por item encerrado. Só reescreve o arquivo se algo mudou. Código de saída 0."""
import argparse, datetime, json, pathlib, sys
from zoneinfo import ZoneInfo

ARQUIVO = "data/oportunidades.json"


def hoje_sp():
    return datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()


def br(d):
    return f"{d.day:02d}/{d.month:02d}/{d.year}"


def expirar(dados, hoje):
    """Altera 'dados' no lugar e devolve a lista de (id, prazo ISO) encerrados."""
    feitos = []
    for o in dados["opportunities"]:
        if o.get("status") != "open" or o.get("autoEncerrar") is False:
            continue
        try:
            prazo = datetime.date.fromisoformat(o.get("deadline") or "")
        except ValueError:
            continue
        if prazo >= hoje:
            continue
        o["status"] = "historical"
        o["statusLabel"] = f"Prazo encerrado em {br(prazo)}"
        rotulo = o.get("deadlineLabel") or br(prazo)
        if "encerrad" not in rotulo.lower():
            o["deadlineLabel"] = f"{rotulo} — encerrado"
        o["encerradoAutomaticamente"] = hoje.isoformat()
        feitos.append((o["id"], o["deadline"]))
    return feitos


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--arquivo", default=ARQUIVO)
    ap.add_argument("--hoje", help="AAAA-MM-DD (só para testes; padrão: hoje em America/Sao_Paulo)")
    ap.add_argument("--simular", action="store_true", help="mostra o que faria e não grava")
    a = ap.parse_args(argv)
    hoje = datetime.date.fromisoformat(a.hoje) if a.hoje else hoje_sp()
    p = pathlib.Path(a.arquivo)
    dados = json.loads(p.read_text(encoding="utf-8"))
    feitos = expirar(dados, hoje)
    for id_, prazo in feitos:
        print(f"{id_}: prazo {prazo} vencido em {hoje.isoformat()} → historical")
    if not feitos:
        print(f"Nada a encerrar em {hoje.isoformat()}.")
    elif a.simular:
        print("(simulação: nada gravado)")
    else:
        p.write_text(json.dumps(dados, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
