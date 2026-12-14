# Radar de inovação

## Vencimento automático das oportunidades

`data/oportunidades.json` é atualizado sozinho, todo dia às 03:30 (Brasília), pela rotina `.github/workflows/expirar-oportunidades.yml` (script `scripts/expirar_oportunidades.py`, testes em `scripts/teste_expirar_oportunidades.py`):

- uma oportunidade `open` cujo `deadline` (AAAA-MM-DD) já passou vira `historical`, com `statusLabel` "Prazo encerrado em DD/MM/AAAA", o `deadlineLabel` acrescido de "— encerrado" e o campo `encerradoAutomaticamente` com a data da rotina; `verifiedAt` **não** muda, porque a conferência de fonte continua humana;
- **prorrogação:** edite `deadline` e `deadlineLabel` antes do prazo. Se a rotina já encerrou, volte `status` para `open`, corrija prazo e rótulos e apague `encerradoAutomaticamente`;
- **exceção:** `"autoEncerrar": false` (com `autoEncerrarNota` explicando) para prazos que não são de inscrição, como o de aprovação de pleitos do OP-014;
- itens sem `deadline` ISO, `upcoming`, `historical` e `closed` não são tocados;
- se a rotina falhar, o GitHub avisa por e-mail quem editou o agendamento e o resumo da execução explica; as Issues deste repositório continuam desligadas de propósito.

Os problemas `P-xxx` (planilha do repositório privado) não entram nesta rotina.

## Licença

- **Código** (páginas, scripts e estilos): licença MIT, ver [LICENSE](LICENSE).
- **Organização, seleção e textos próprios** do projeto: Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0), ver [LICENSE-CONTEUDO](LICENSE-CONTEUDO). Como citar: projetoindustrial, radar-inovacao, 2026, https://github.com/projetoindustrial/radar-inovacao
- **Conteúdo de terceiros** (dados, marcas, imagens, fontes tipográficas): pertence aos respectivos titulares e segue as licenças de origem; confirme-a na fonte antes de reutilizar.
