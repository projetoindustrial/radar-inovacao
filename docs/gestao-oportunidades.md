# Gestão do catálogo de oportunidades

A página `oportunidades.html` carrega os cartões a partir de `data/oportunidades.json`.

## Como incluir ou atualizar uma oportunidade
1. Edite o array `opportunities` em `data/oportunidades.json`.
2. Use um `id` único e estável, por exemplo `OP-005`.
3. Atualize `verifiedAt` sempre que conferir a fonte.
4. Abra um Pull Request para revisão antes de publicar.

## Campos
- `id`: identificador único.
- `type`: `funding`, `award` e/ou `partner`.
- `status`: `open`, `closed`, `historical` ou `upcoming` (anunciada/aprovada, mas ainda sem inscrições confirmadas).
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


## Registros adicionados na rodada ampla de dezembro de 2026

O catálogo foi ampliado com:
- Finep Mais Inovação Brasil — carteira agregada de R$ 3,3 bilhões (13 chamadas). Este registro é informativo e não deve ser somado às chamadas temáticas.
- Finep COOPERAMAIS Brasil Tecnologias — R$ 120 milhões, com prazo indicado até 30/04/2027.
- Finep Inovacred 4.0 — projetos de até R$ 30 milhões; financiamento reembolsável, sem inclusão no total de subvenção.
- Finep Mais Inovação — Tecnologias Digitais — chamada histórica de R$ 300 milhões, com prazo encerrado em 14/10/2026.
- Prêmio Mulheres Inovadoras — prêmio individual de R$ 120 mil para startups vencedoras; edição 2026 concluída.
- Prêmio Sebrae Startups — premiações de R$ 10 mil, R$ 40 mil e R$ 250 mil por etapa; edição 2026 concluída.

Não interpretar valores máximos de projeto, orçamentos totais de chamadas, crédito reembolsável e premiações individuais como se fossem a mesma modalidade de recurso. O registro de R$ 3,3 bilhões é um guarda-chuva que contém chamadas temáticas e não deve ser adicionado aos respectivos subtotais.


## Segunda rodada — dezembro de 2026

Novos registros adicionados:
- FAPERJ Centelha RJ III: R$ 8.158.260 de subvenção global para até 47 projetos, com teto de R$ 128 mil por projeto e bolsas CNPq de R$ 45.580 por projeto. Seleção em andamento; sem novas inscrições.
- Mover/Fundep — Mobilidade Veicular Inteligente: até R$ 15 milhões na chamada, com projetos de R$ 4–5 milhões. Pré-propostas encerradas; recursos da primeira etapa até 16/12/2026 e propostas completas apenas para selecionados.
- FAPESP PIPE Indústria do Futuro: R$ 25 milhões globais e até R$ 500 mil por projeto. Pré-propostas encerradas; propostas completas até 09/12/2026 apenas para enquadrados.
- BNDES Mais Inovação: R$ 10 bilhões em crédito reembolsável, sendo R$ 7 bilhões para Indústria 4.0 e R$ 3 bilhões para bens de capital verde. Não somar ao total de subvenção. A aprovação de pleitos com recursos TR deve ocorrer até 31/12/2026, sujeita à disponibilidade.
- Prêmio ANP de Inovação Tecnológica: reconhecimento honorífico, sem repasse financeiro. Os mais de R$ 675 milhões citados correspondem ao valor dos investimentos dos projetos inscritos, não ao prêmio.

Atenção: status "historical" pode incluir chamadas com etapas posteriores ainda em curso para proponentes previamente habilitados. A descrição do prazo deve deixar claro se a etapa é de nova submissão, recurso ou proposta completa restrita a selecionados.


## Terceira rodada — Petrobras, ANP e CNPq (05/12/2026)

Foram incluídos sete registros:
- OP-016 Petrobras — Sistema de Estabilização e Rotação de Cargas Suspensas: pré-propostas até 10/12/2026; automação, sensores, controle e segurança de içamento. Valor não divulgado.
- OP-017 Petrobras — Manufatura Aditiva Metálica para Peças Críticas: pré-propostas até 17/12/2026; ciclo digital e industrial de fornecimento para ativos offshore e industriais. Valor não divulgado.
- OP-018 Petrobras — CTPP: limpeza de dutos submarinos com PIG propelido por flexitubo: pré-propostas até 18/12/2026; desenvolvimento até protótipo e teste em ambiente real. Valor não divulgado.
- OP-019 Petrobras — Remoção offshore de Bend Stiffener: pré-propostas até 17/12/2026; ferramentas de remoção rápida e de menor custo. Valor não divulgado.
- OP-020 Petrobras — Prevenção de quedas de IBC e FIBC: pré-propostas até 23/12/2026; dispositivos e sistemas de içamento e contenção. Valor não divulgado.
- OP-021 Petrobras — Radar de Soluções, Ciclo 4: captação de soluções de startups com componente de PD&I e aderência aos portfólios tecnológicos; prazo indicado 31/12/2026. Não é orçamento garantido.
- OP-022 CNPq/Petrobras — Projeto InspirAÇÃO: R$ 30,24 milhões globais para bolsas ATP-B; inscrições até 08/12/2026; público-alvo ICTs e IES. Não é verba de custeio ou capital para projetos industriais.

Regras editoriais específicas:
- O tipo "partner" também abrange desafios tecnológicos corporativos e mecanismos de conexão/teste, não apenas cooperação formal.
- Não atribuir valor financeiro a desafios Petrobras quando a fonte não informa orçamento. Usar "valor não divulgado" e deixar amountValueBRL nulo.
- Distinguir aquisição de solução (teste em ambiente real e possível contratação posterior) de cooperação tecnológica (desenvolvimento conjunto com ICT/empresa).
- O Radar de Soluções da Petrobras é prospecção/conexão com portfólios de PD&I, não chamada com verba garantida.
- O Projeto InspirAÇÃO tem orçamento de R$ 30,24 milhões exclusivamente para bolsas ATP-B; não classificar como subvenção para desenvolvimento de tecnologia.
- A cláusula de PD&I da ANP representa um canal estrutural de investimento: contratos podem exigir 1% ou 0,5% da receita bruta conforme modalidade. O Relatório de Gestão da ANP 2025 reportou R$ 3,4 bilhões de obrigação apurada até setembro de 2025 e mais de R$ 8 bilhões associados a 774 projetos iniciados em 2025. Esses valores são contexto do ecossistema, não novas chamadas nem recursos livres a somar ao indicador da vitrine. Fontes: https://www.gov.br/anp/pt-br/assuntos/tecnologia-meio-ambiente/pesquisa-desenvolvimento-inovacao/investimentos-em-pd-i e https://www.gov.br/anp/pt-br/acesso-a-informacao/transparencia/rg/relatorio-gestao-2025.pdf


## Quarta rodada — NAVE 2ª edição da ANP (05/12/2026)

Foi incluído OP-023 em status `upcoming`, sem prazo e sem valor numérico. A ANP aprovou o edital em 04/12/2026, mas a notícia institucional consultada não informa orçamento nem calendário de inscrições. O programa prevê 20 desafios em quatro macrotemas, projetos com execução de até 24 meses, segmentação de startups por maturidade tecnológica e prioridade classificatória regional. A 1ª edição repassou mais de R$ 30 milhões a 21 startups; esse dado é histórico e não deve ser atribuído à 2ª edição.

A página passou a distinguir `upcoming` de `open` e a exibir contador de programas em preparação. O contador de inscrições abertas considera somente oportunidades com status `open` e prazo ainda não vencido. Ver também `docs/matriz-conexao-nave-anp.md`.

Fonte: https://www.gov.br/anp/pt-br/canais_atendimento/imprensa/noticias-comunicados/nave-anp-aprova-edital-da-2a-edicao-de-seu-programa-de-empreendedorismo


## Quinta rodada — FAPESP PIPE e CNPq/CAPES MAI/DAI (05/12/2026)

- OP-024 FAPESP PIPE Jornada Tecnológica, 2ª Rodada 2026: dotação global de R$ 50 milhões, teto de R$ 500 mil por projeto, pré-propostas até 26/01/2027 e propostas completas até 29/03/2027 somente para enquadradas. Subvenção não reembolsável para pequenas empresas paulistas; o montante global foi incluído no indicador de oportunidades em destaque.
- OP-025 CNPq/CAPES MAI/DAI 2026: propostas até 11/12/2026 para pesquisas de mestrado e doutorado em parceria com empresas. Foi classificado como parceria/formação, sem valor numérico no indicador, pois os recursos são bolsas e não verba livre para a empresa.

Fontes oficiais: https://fapesp.br/18515 e https://www.gov.br/cnpq/pt-br/chamadas/todas-as-chamadas/chamadas-2026/chamada-no-30-2026/chamada-publica-cnpq-N-30-2026


## Matriz de conexões oportunidades–desafios (05/12/2026)

Foi criada a matriz dinâmica em `data/matriz-conexoes.json` e a visualização `conexoes.html`, cruzando as 25 oportunidades cadastradas com os 273 desafios de `data.json`. O cruzamento registra correspondências diretas, aderências temáticas e referências históricas separadamente. IDs foram adicionados ao campo `relatedChallenges` das oportunidades mapeadas para manter interoperabilidade.

**Cuidado editorial:** uma relação temática não comprova elegibilidade, aprovação, parceria ou equivalência de escopo. A referência histórica ao NAVE 1 não deve ser confundida com os 20 desafios da edição 2. A matriz deve ser revista quando os editais completos e novos desafios forem publicados.


## Sexta rodada — pacotes por macroárea (05/12/2026)

Foram incluídos cinco registros a partir dos pacotes de Emissões e descarbonização, Resíduos e circularidade, Hidrogênio e biomassa e Materiais avançados, depois de conferidos em fonte oficial ou de imprensa:
- OP-026 Presiq: regulamentado pelo Decreto nº 13.196/2026 (assinado em 02/12/2026). Status `upcoming` porque a vigência começa em 01/01/2027 e o edital de seleção da modalidade investimento não foi localizado. Crédito financeiro (compensação ou ressarcimento), não subvenção; teto de R$ 50 milhões por ano por projeto, até dois anos; exige lucro real, pré-habilitação no MDIC e habilitação na Receita Federal. Não entra no indicador de volume.
- OP-027 PHBC: teto de R$ 18,3 bilhões em créditos fiscais (CSLL) de 2030 a 2034, regulamentado pelo Decreto nº 13.096/2026. Status `upcoming`: o procedimento concorrencial do Ministério da Fazenda ainda está em estruturação. Não entra no indicador de volume.
- OP-028 Eletrolisador Nacional (Finep + Petrobras, R$ 150 milhões): propostas encerradas em 21/09/2026; resultado final previsto até 30/12/2026. Já está contido na carteira de OP-005. O cronograma vem de cobertura de imprensa; conferir no portal da Finep.
- OP-029 Finep Economia Circular e Cidades Sustentáveis (R$ 150 milhões): encerrada em 31/08/2026; já contida em OP-005.
- OP-030 Centro de Competência Embrapii em Hidrogênio (UFPR): R$ 60 milhões do FNDCT para estruturar o centro, não para empresas; registrado como parceiro ICT.

Os cinco registros ainda não têm desafios associados (`relatedChallenges` vazio) e não constam em `data/matriz-conexoes.json`; a associação deve ser validada por uma pessoa. Os intervalos de payback e ROI dos pacotes não foram publicados porque não trazem fonte primária.

### Ligações registradas em 05/12/2026
- OP-028 com P-239 como correspondência direta (mesmo edital). Demais ligações de OP-027, OP-028, OP-029 e OP-030 são aderência temática a validar. OP-026 (Presiq) permanece sem desafios associados, por ser um programa de modernização geral.
