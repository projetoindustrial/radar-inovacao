# Gestão do catálogo de oportunidades

A página `oportunidades.html` carrega os cartões a partir de `data/oportunidades.json`.

## Como incluir ou atualizar uma oportunidade

1. Edite o array `opportunities` em `data/oportunidades.json`.
2. Use um `id` único e estável, por exemplo `OP-005`.
3. Atualize `verifiedAt` sempre que conferir a fonte.
4. Abra um Pull Request para revisão antes de publicar.

## Campos principais

- `id`: identificador único.
- `type`: `funding`, `award` e/ou `partner`.
- `status`: `open`, `closed` ou `historical`.
- `amountLabel`: valor ou descrição do reconhecimento.
- `amountValueBRL`: valor numérico em reais ou `null`.
- `includeInHeadlineTotal`: define se o montante entra no indicador agregado.
- `amountNote`: explica o que o valor representa.
- `deadline`: data ISO `AAAA-MM-DD` ou `null`.
- `eligibility`: público elegível, conforme o regulamento.
- `relatedChallenges`: IDs dos desafios associados.
- `links`: fontes oficiais verificáveis.
- `verifiedAt`: data da última verificação.
- `featured`: define se aparece na vitrine principal.

## Regras editoriais

- Não classificar financiamento, crédito ou orçamento de chamada como prêmio.
- Não somar valores de modalidades diferentes, parcelas sobrepostas ou recursos já contabilizados.
- Não marcar uma oportunidade como aberta sem conferir prazo, elegibilidade e situação na fonte oficial.
- O status da oportunidade é independente do status do desafio relacionado.
- Preferir o edital/regulamento oficial; notícias institucionais são fontes auxiliares.
- Registrar contrapartidas, público elegível e datas-limite.
- Ao encerrar o prazo, alterar o status e revisar o rótulo.
- A associação entre oportunidade e desafio deve ser validada por uma pessoa.

## Limitação técnica

O site estático lê o catálogo JSON, mas não grava alterações feitas por visitantes. A manutenção é feita pelo GitHub. Um cadastro administrativo dentro do Radar exigirá autenticação, API, persistência e histórico de alterações. Nunca exponha token do GitHub ou credenciais no JavaScript do navegador.
