#!/usr/bin/env python3
"""Encerra, pelo prazo, os problemas Aberto de data.json e refaz o index.html estático (backlog #399).

Regra: situacao "Aberto" com "prazo" (AAAA-MM-DD) anterior a hoje (America/Sao_Paulo) vira "Encerrada".
Quando algo muda, "gerado_em" passa a ser a data de hoje e o resumo e a lista do index.html são refeitos
(scripts/estatico.py). O build do repositório privado aplica a mesma regra, para não reabrir o que esta
rotina encerrou. Não toca: sem prazo, "Em andamento", "Encerrada", "Resolvido".
Prorrogação: ajuste o "prazo" na planilha do repositório privado ANTES do prazo e rode o build.

Uso: python3 scripts/expirar_problemas.py [--data data.json] [--index index.html] [--hoje AAAA-MM-DD] [--simular]"""
import argparse, datetime, json, pathlib, sys
from zoneinfo import ZoneInfo

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import estatico


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", default="data.json")
    ap.add_argument("--index", default="index.html")
    ap.add_argument("--hoje", help="AAAA-MM-DD (só para testes; padrão: hoje em America/Sao_Paulo)")
    ap.add_argument("--simular", action="store_true", help="mostra o que faria e não grava")
    a = ap.parse_args(argv)
    hoje = datetime.date.fromisoformat(a.hoje) if a.hoje else datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()
    pd, pi = pathlib.Path(a.data), pathlib.Path(a.index)
    dados = json.loads(pd.read_text(encoding="utf-8"))
    feitos = estatico.expirar_problemas(dados["itens"], hoje)
    for id_, prazo in feitos:
        print(f"{id_}: prazo {prazo} vencido em {hoje.isoformat()} → Encerrada")
    if not feitos:
        print(f"Nenhum problema a encerrar em {hoje.isoformat()}.")
    elif a.simular:
        print("(simulação: nada gravado)")
    else:
        dados["gerado_em"] = estatico.br(hoje)
        pd.write_text(estatico.dumps_data(dados), encoding="utf-8")
        pi.write_text(estatico.renderizar(pi.read_text(encoding="utf-8"), dados["itens"],
                                          estatico.rev_de(dados), dados["gerado_em"]), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
