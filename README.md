# Radar de inovação

> **Aviso:** as pendências deste projeto agora são mantidas no repositório central `projetoindustrial/backlog` (privado), no arquivo `projetos/radar-inovacao.md`. Atualize lá, não aqui.

Mapa interativo de problemas e desafios da indústria química e petroquímica: indicadores por macroárea, grafo e lista filtrável.

- Cada item aponta para a fonte original; os textos das fontes não são reproduzidos aqui.
- Funciona sem JavaScript: a lista completa já vem no HTML (indexável e legível por leitores de tela). Indicadores e grafo são complementos.
- Abas: **Indicadores** (tela inicial no celular), **Grafo** (tela inicial no computador) e **Lista** (no computador a lista fica sempre ao lado).
- Link direto por problema: https://projetoindustrial.github.io/radar-inovacao/#P-093
- Dados: `data.json`, gerado a partir da Lista de Problemas (a revisão aparece no cabeçalho do site) por um script mantido no repositório privado de trabalho.
- Sem dependências além da fonte IBM Plex Sans (Google Fonts). Sem rastreamento.

## Formato de cada item (`data.json`, versão 2)

`id`, `t` título, `o` quem colocou, `situacao` (Aberto, Em andamento, Encerrada ou Resolvido), `origem` (Demanda, Solução de estudante, Ideia nossa, Pesquisa ou método ou Sem status), `m` macroárea, `g` tema, `a` aderência, `l` link da fonte, `d` data da fonte (texto livre), `prazo` e `verificado_em` em AAAA-MM-DD (opcionais), `p` ids relacionados, `ds` fichas DS.

Cada item tem `situacao` **ou** `origem`. Item só com `origem` aparece como "Sem situação" (ponto apagado no grafo).

## Como atualizar

Os dados são gerados e validados no repositório privado de trabalho (script gerador e validador). Aqui ficam só os arquivos publicados: `index.html`, `app.js`, `style.css`, `data.json`, `sitemap.xml`, `og.png`.
