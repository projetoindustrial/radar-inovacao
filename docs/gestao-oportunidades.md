# Gestão do catálogo de oportunidades

O catálogo exibido em `oportunidades.html` é mantido em `data/oportunidades.json`. A página lê esse arquivo e monta os cartões, filtros e indicadores automaticamente.

## Como incluir ou atualizar uma oportunidade

1. Abra `data/oportunidades.json` no GitHub.
2. Edite o array `opportunities`, mantendo cada registro como um objeto JSON válido.
3. Use um `id` único e estável, por exemplo `OP-005`.
4. Atualize `verifiedAt` sempre que conferir a fonte.
5. Salve a alteração em uma branch e abra um Pull Request para revisão.

## Campos principais

| Campo | Uso |
|---|---|
| `id` | Identificador único |
| `type` | Um ou mais de `funding`, `award`, `partner` |
| `status` | `open`, `closed` ou `historical` |
| `statusLabel` | Texto apresentado ao visitante |
| `amountLabel` | Valor ou descrição de reconhecimento |
| `amountValueBRL` | Valor numérico em reais; use `null` se não houver valor monetário |
| `includeInHeadlineTotal` | Se o valor entra no indicador agregado |
| `amountNote` | Explicação do que o montante representa |
| `deadline` | Data ISO `AAAA-MM-DD`, ou `null` |
| `eligibility` | Público elegível conforme regulamento |
| `relatedChallenges` | IDs dos desafios do Radar associados |
| `links` | Uma ou mais fontes verificáveis |
| `verifiedAt` | Data da última verificação da informação |
| `featured` | Se aparece na vitrine principal |

## Regras editoriais e de qualidade

- Não classificar financiamento, crédito ou orçamento de chamada como prêmio.
- Não somar valores que representem modalidades diferentes, parcelas sobrepostas ou recursos já contabilizados em outra chamada.
- O indicador agregado deve incluir somente registros explicitamente marcados com `includeInHeadlineTotal: true`.
- Não usar `open` sem conferir prazo, elegibilidade e situação na fonte oficial.
- O status da oportunidade é independente do status do desafio relacionado.
- Preferir página oficial do edital ou regulamento; notícias institucionais servem como apoio, não substituem regras completas.
- Registrar restrições, contrapartidas, público elegível e datas-limite.
- Quando o prazo terminar, alterar o status para `closed` ou `historical` e revisar o rótulo.
- A associação entre oportunidade e desafio deve ser validada por uma pessoa; aderência sugerida por IA não deve ser publicada automaticamente.
- Antes de publicar, conferir todos os links, valores, prazos e requisitos.

## Limitação técnica da versão atual

O site estático consegue ler o catálogo JSON, mas não grava alterações feitas por visitantes. A manutenção é feita pelo GitHub. Para oferecer cadastro administrativo dentro do próprio Radar, será necessário implementar autenticação, API e persistência com controle de permissões e histórico de alterações. Não exponha token do GitHub ou credenciais no JavaScript do navegador.
