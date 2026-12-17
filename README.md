# Radar de inovação

## Verificação semanal de links

A rotina `.github/workflows/verificar-links.yml` roda toda segunda (03:45 em Brasília) e confere se os links de `data.json` (campo `l`) e de `data/oportunidades.json` (campos `url`) ainda abrem. Só lê o repositório; não grava nada.

- **Cada link é conferido uma vez**, e o relatório ordena pelo número de itens afetados: dois PDFs da ANP sustentam dezenas de problemas, então um deles quebrado aparece no topo com a lista dos itens.
- **Quebrado** (404 ou 410 confirmados com GET, ou domínio que não resolve) deixa a execução vermelha e o GitHub avisa por e-mail quem editou o agendamento. **Incerto** (403, 429, 5xx, tempo esgotado) é só aviso, porque muitos sites oficiais barram robôs. **Movido** (responde, mas em outro endereço) aparece para você atualizar o link.
- O relatório fica no resumo da execução e no artefato `links-relatorio` (30 dias). Para rodar na hora: aba Actions, "Verificar links", Run workflow.
- Código em `scripts/verificar_links.py`; testes em `scripts/teste_verificar_links.py` (servidor local, sem internet; rodam também nos PRs que mexem nesses arquivos).

## Vencimento automático (oportunidades e problemas)

A rotina `.github/workflows/expirar-oportunidades.yml` roda todo dia às 03:30 (Brasília) e encerra, pelo prazo, o que venceu. Ela só mexe em `data/oportunidades.json`, `data.json` e `index.html`.

**Oportunidades** (`scripts/expirar_oportunidades.py`, testes em `scripts/teste_expirar_oportunidades.py`):

- uma oportunidade `open` cujo `deadline` (AAAA-MM-DD) já passou vira `historical`, com `statusLabel` "Prazo encerrado em DD/MM/AAAA", o `deadlineLabel` acrescido de "— encerrado" e o campo `encerradoAutomaticamente` com a data da rotina; `verifiedAt` **não** muda, porque a conferência de fonte continua humana;
- **prorrogação:** edite `deadline` e `deadlineLabel` antes do prazo. Se a rotina já encerrou, volte `status` para `open`, corrija prazo e rótulos e apague `encerradoAutomaticamente`;
- **exceção:** `"autoEncerrar": false` (com `autoEncerrarNota` explicando) para prazos que não são de inscrição, como o de aprovação de pleitos do OP-014;
- itens sem `deadline` ISO, `upcoming`, `historical` e `closed` não são tocados.

**Problemas** (`scripts/expirar_problemas.py`, módulo compartilhado `scripts/estatico.py`, testes em `scripts/teste_expirar_problemas.py`):

- um problema `Aberto` com `prazo` (AAAA-MM-DD) anterior a hoje vira `Encerrada` em `data.json`; `gerado_em` passa a ser a data da rotina e o resumo e a lista estática do `index.html` são refeitos;
- `Em andamento`, `Resolvido`, `Encerrada` e itens sem `prazo` não são tocados;
- a planilha e o `build_site.py` ficam no repositório privado, que importa `scripts/estatico.py` deste repositório e aplica a **mesma regra** no build, para um build novo não reabrir o que a rotina encerrou;
- **prorrogação:** corrija o `Prazo` na planilha do repositório privado antes do prazo e rode o build;
- o teste confere que `scripts/estatico.py` reproduz, byte a byte, o `index.html` publicado: se alguém editar a lista estática à mão, ele falha.

Se a rotina falhar, o GitHub avisa por e-mail quem editou o agendamento e o resumo da execução explica; as Issues deste repositório continuam desligadas de propósito.

## Licença

- **Código** (páginas, scripts e estilos): licença MIT, ver [LICENSE](LICENSE).
- **Organização, seleção e textos próprios** do projeto: Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0), ver [LICENSE-CONTEUDO](LICENSE-CONTEUDO). Como citar: projetoindustrial, radar-inovacao, 2026, https://github.com/projetoindustrial/radar-inovacao
- **Conteúdo de terceiros** (dados, marcas, imagens, fontes tipográficas): pertence aos respectivos titulares e segue as licenças de origem; confirme-a na fonte antes de reutilizar.
