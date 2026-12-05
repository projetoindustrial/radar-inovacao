# Radar de inovação

Mapa interativo de problemas e desafios da indústria química e petroquímica: indicadores por macroárea, grafo e lista filtrável.

- Cada item aponta para a fonte original; os textos das fontes não são reproduzidos aqui.
- Funciona sem JavaScript: a lista completa já vem no HTML (indexável e legível por leitores de tela). Indicadores e grafo são complementos.
- Abas: **Indicadores** (tela inicial no celular), **Grafo** (tela inicial no computador) e **Lista** (no computador a lista fica sempre ao lado).
- Link direto por problema: https://projetoindustrial.github.io/radar-inovacao/#P-093
- Dados: `data.json`, gerado a partir da Lista de Problemas rev8.6 por um script mantido no repositório privado de trabalho.
- Sem dependências além da fonte IBM Plex Sans (Google Fonts). Sem rastreamento.

## Formato de cada item (`data.json`)

`id`, `t` título, `o` quem colocou, `s` situação **ou** tipo de origem, `m` macroárea, `g` tema, `a` aderência, `l` link da fonte, `d` data da fonte (texto livre), `pz` prazo em AAAA-MM-DD (opcional), `p` ids relacionados, `ds` fichas DS.

O campo `s` ainda mistura dois conceitos. O app separa: Aberto, Em andamento, Encerrada e Resolvido são **situação**; Demanda, Solução de estudante, Ideia nossa, Pesquisa ou método e Sem status são **tipo de origem** e aparecem como "Sem situação". Correção definitiva: dois campos no gerador (rev8.7).

## Como atualizar

Os dados são gerados e validados no repositório privado de trabalho (script gerador e validador). Aqui ficam só os arquivos publicados: `index.html`, `app.js`, `style.css`, `data.json`, `sitemap.xml`, `og.png`.
