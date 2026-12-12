# Qualidade do frontend

Registro inicial da fundação (antes do login): sem telas e sem testes funcionais. Comandos de validação: pnpm check e pnpm format:check. Jest está configurado para jsdom e ESM com TSX; --passWithNoTests torna explícita a ausência inicial de specs. Adicionar testes de comportamento junto da implementação; não contabilizar ausência de testes como aprovação de fluxo.

Em 21/11/2026, passaram lint, typecheck, build e format:check. A instalação com pnpm install --frozen-lockfile também passou. pnpm check executou Jest com zero testes, conforme a configuração explícita; não houve teste funcional de UI. [Saída das verificações](validation/evidence/2026-11-21-check.txt). Na fundação inicial, integração com backend, navegador, acessibilidade e avaliação visual do protótipo não foram comprovadas; a rodada de login abaixo registra a evolução posterior.

## Login — 21/11/2026

Seis testes Jest verificam normalização e sucesso do contrato HTTP, conta inexistente (401), demo bloqueada (403), sucesso sem token, erro interno sem exposição dos detalhes e indisponibilidade de rede. Não são testes completos de componentes React.

Verificação no navegador com o backend local: preencher conta demo, mostrar/ocultar senha, autenticar Ana, confirmar sessão, sair e receber erro de conta inexistente com foco no aviso. Também conferidos layout desktop 1440×1000 e mobile 390×844, sem overflow horizontal. Após reload, sessão é descartada. Capturas desktop/mobile foram salvas como evidência visual; não foi executada auditoria automatizada de acessibilidade ou jornada de chat.

[Saída do check do login](validation/evidence/2026-11-21-login-check.txt). [Desktop](validation/evidence/login-desktop.jpg) e [mobile](validation/evidence/login-mobile.jpg). Backend não foi alterado; nenhuma avaliação paga de IA foi executada.

## Migração para Yarn — 21/11/2026

Frontend passou a usar Yarn 1.22.22, com yarn.lock próprio e remoção do pnpm-lock.yaml. Backend mantém pnpm e seu lockfile sem alterações. Instalação refeita sem reaproveitar node_modules do pnpm; a instalação anterior foi preservada temporariamente fora do projeto.

Aprovados yarn install --frozen-lockfile --non-interactive, yarn run check (lint, tipos, 6 testes e build) e yarn format:check. Use yarn run check: yarn check é um comando nativo do Yarn Classic e não executa o script de qualidade do projeto. As referências a pnpm acima são registros das rodadas anteriores. Não foi repetido o teste de navegador, pois esta rodada mudou apenas o gerenciador e a documentação.

[Check com Yarn](validation/evidence/2026-11-21-yarn-check.txt) e [formatação](validation/evidence/2026-11-21-yarn-format.txt).

## Perfil — 21/11/2026

Implementado perfil somente leitura, aberto após autenticar, com layout compartilhado, identidade fornecida pela API, carregamento, retry, tratamento de 401 e saída. Verificados no navegador login real de Markus, nome/e-mail/papel corretos e saída ao login. Desktop 1440×1000 e celular 390×844 sem overflow horizontal; capturas em [desktop](validation/evidence/profile-desktop.jpg) e [mobile](validation/evidence/profile-mobile.jpg).

`yarn run check` passou: lint, tipos, 12 testes em duas suítes e build. São testes de contratos HTTP, não testes completos de componentes. Seis testes novos cobrem Bearer sem identidade na URL, 401, erro interno, nome ausente, papel inválido e falha de rede. Formatação aprovada. Não houve auditoria automatizada de acessibilidade, redefinição de senha, edição de dados ou teste de chat. Nenhuma dependência nova foi adicionada.

[Evidências do check](validation/evidence/2026-11-21-profile-check.txt) e [formatação](validation/evidence/2026-11-21-profile-format.txt). O backend possui rodada própria documentada em [qualidade da API](../../nexo-assist-api/docs/quality.md).

## Primeira tela de atendimento — 21/11/2026

`yarn run check` aprovado com 21 testes em quatro suítes, lint, tipos e build. Os nove testes novos cobrem montagem sem POST, bloqueio de envio concorrente, retry com UUID/conteúdo idênticos, rotas de mensagens humanas em waiting/human, comando de confirmação sem reconstruir payload, estado inválido, draft malformado e autoria de analista. Não foram adicionadas dependências nem reduzidas regras de lint.

No navegador, com as APIs e o worker locais já ativos e LLM_MODE=disabled: login de Markus abriu Atendimento; sugestão preencheu texto; ir ao perfil e voltar preservou esse texto; primeiro envio criou conversa e persistiu a mensagem; o worker encaminhou para waiting; informação adicional foi gravada pelo endpoint humano; Nova conversa voltou à abertura, e Conversas anteriores retomou as duas mensagens e a resposta persistida. Uma conversa fictícia identificada como teste local foi mantida no histórico de Markus.

Conferidos desktop 1440×1000 e mobile 390×844 sem overflow horizontal. [Tela inicial desktop](validation/evidence/attendance-desktop.jpg), [mobile](validation/evidence/attendance-mobile.jpg), [conversa real](validation/evidence/attendance-conversation.jpg), [check](validation/evidence/2026-11-21-attendance-check.txt) e [formatação](validation/evidence/2026-11-21-attendance-format.txt).

Limites: atualização por polling de snapshots, não SSE. Não houve chamada paga de IA, auditoria automatizada de acessibilidade, aceite visual dos fluxos completos de artigos/draft/confirm com modelo real ou repetição da suíte backend nesta rodada, pois seu código e contratos não foram alterados. Nova sessão exige login; estado de envio pendente é somente em memória.

## Revalidação local — 22/11/2026

yarn run check aprovado: lint, tipos, 21 testes em quatro suítes e build. Execução com Node 24 e Yarn 1.22.22. Esta rodada valida a suíte automatizada existente; não repetiu navegador, auditoria de acessibilidade ou fluxos com modelo real. Backend possui rodada separada em [qualidade da API](../../nexo-assist-api/docs/quality.md).

## Console do analista — task 1 — 12/12/2026

Implementados acesso local por token validado em /auth/me, montagem por papel, fila inicial waiting, filtros por estado/atribuição a mim, resumo real, histórico somente leitura e paginação por cursor. Não houve alteração de API, banco, dependências ou lockfiles nesta task. Ações humanas e SSE continuam pendentes.

Verificação automatizada: yarn run check aprovado com 31 testes em seis suítes, lint, tipos e build. Dez testes novos cobrem leitura sem mutações, Bearer, filtros no servidor, cursor e deduplicação, cancelamento/resposta tardia, histórico anterior, retry de página, resposta inválida, 401 e validação do papel no acesso local. Os testes de frontend usam transporte controlado; não comprovam autorização do backend por si sós.

Navegador com API local, banco persistido e LLM_MODE=disabled: token demo de analista validado, fila waiting exibida, resumo/histórico existente aberto com autoria Funcionário e decisões, filtros atribuídas a mim e encerradas retornaram vazio, seleção foi limpa ao filtrar, perfil mostrou papel Analista e retorno ao console restaurou a fila inicial. Somente leitura dos dados existentes; nenhuma conversa, ticket ou inferência foi criada nesta validação.

Inspeção visual em viewport ampla e estreita: [desktop](validation/evidence/2026-12-12-console-desktop.jpg) e [mobile](validation/evidence/2026-12-12-console-mobile.jpg). Overrides solicitados à ferramenta foram 1440×1000 e 390×844; a leitura DOM no modo estreito informou innerWidth=487 e scrollWidth=468, portanto não se afirma resolução efetiva de 390 px. A primeira tentativa de screenshot estreito falhou; a captura posterior funcionou. Teclado operou filtros e seleção direcionou foco ao contexto. Isso não constitui auditoria completa de acessibilidade.

Limites: não exercitados no navegador volume maior que 20 conversas/100 mensagens, falhas HTTP, expiração real ou concorrência; esses cenários de controle de leitura possuem testes automatizados conforme o recorte acima. Protótipo remoto indisponível pela ferramenta de pesquisa, sem comparação de fidelidade ao Anexo C. Sem avaliação de IA real ou repetição das suítes backend. O aviso de handles da rodada backend anterior permanece fora do escopo desta task.

[Check](validation/evidence/2026-12-12-console-check.txt) e [formatação](validation/evidence/2026-12-12-console-format.txt).

## Atendimento do analista — task 2 — 12/12/2026

Implementados claim, resposta por human-messages, release e close no console existente. Ações seguem estado e atribuição retornados pelo servidor; devolução/encerramento têm confirmação inline. Não houve alteração de comportamento do backend, contrato HTTP, migrations, dependências ou lockfiles nesta task. Texto de instruções, roadmap, produto e matriz foram atualizados para refletir a UI.

`yarn run check` aprovado com 49 testes em sete suítes, lint, tipos e build; `yarn format:check` aprovado. Dezoito testes novos cobrem duplo clique, atribuição, estados, mensagem com UUID/conteúdo preservado, retry/reconciliação após perda de resposta, conflito 403/409, 401, resposta inválida, falha apenas na leitura posterior e confirmação/cancelamento/foco dos controles. Os cenários de falha de rede e concorrência desta rodada usam transporte controlado no frontend; não foram injetadas falhas na stack de desenvolvimento.

Navegador com API local: criadas duas conversas fictícias na conta demo de Markus, por HTTP autenticado, com handoff explícito e mensagem humana inicial. Na primeira, o analista assumiu, respondeu e devolveu ao assistente; estado agent e atribuição nula foram conferidos pelo funcionário via HTTP. Na segunda, assumiu, cancelou a confirmação sem encerrar e depois confirmou o encerramento. Funcionário distinto recebeu 404, funcionário dono não pôde executar claim (403), e mensagem após close foi recusada (409).

A primeira conversa foi reutilizada, com handoff explícito, para troca entre duas sessões independentes de navegador: analista assumiu, funcionário leu a resposta, enviou retorno humano, analista consultou por Atualizar histórico e respondeu. O funcionário recebeu a nova resposta pelo polling existente. O analista encerrou; o compositor sumiu no console e ficou desabilitado para o funcionário, preservando histórico. Leitura final confirmou duas mensagens de cada papel, requestIds únicos, nenhuma mensagem assistant e estado closed sem atribuição. Ambas as conversas fictícias continuam persistidas e encerradas; os atendimentos preexistentes foram preservados. Nenhum ticket ou chamada paga de IA foi criado por esses testes.

O primeiro screenshot revelou colisão da classe attendance-actions com o cabeçalho do funcionário. O seletor do novo componente foi isolado como analyst-attendance-actions e reinspecionado. Foco no compositor após assumir/enviar, na confirmação inline e no feedback após encerrar foi observado no navegador. Screenshot final e inspeção DOM em largura efetiva 1280 px (scrollWidth=1265) sem overflow horizontal; o override estreito solicitado não mudou a largura DOM deste tab, portanto esta rodada não comprova breakpoint mobile. A auditoria completa de acessibilidade e fidelidade ao protótipo permanece na task 4.

Limites: SSE ainda ausente; fila/histórico do analista atualizam manualmente e após ações. Não foi avaliada IA real nem repetida a suíte backend, cujo runtime não mudou. Transições não têm idempotência por chave no contrato: resultado incerto exige consulta e revisão explícita, sem replay automático. Pending/retry ficam somente em memória; sair/recarregar descarta esses dados e exige conferir histórico antes de repetir.

Evidências: [check](validation/evidence/2026-12-12-attendance-check.txt), [formatação](validation/evidence/2026-12-12-attendance-format.txt), [persistência/permissões HTTP](validation/evidence/2026-12-12-attendance-http.json), [atendimento humano](validation/evidence/2026-12-12-attendance-human.jpg) e [encerramento](validation/evidence/2026-12-12-attendance-closed.jpg).

## Perfil somente leitura — task 3 — 12/12/2026

Revisão do perfil existente para os dois papéis, com revalidação ao abrir/atualizar/retomar foco visível, loading/erro, retry, tratamento de sessão expirada e navegação por papel. Corrigido o uso de dados do login em cache sem nova consulta ao abrir o perfil. A identidade confirmada permanece separada do estado de carregamento para preservar o rascunho do funcionário em falhas transitórias; 401 remove essa identidade e bloqueia a navegação. Requests cancelados/tardios não substituem o perfil atual. O acesso de analista apresenta método por token sem botão de redefinição de senha.

Frontend: yarn run check aprovado com 70 testes em dez suítes, lint, tipos e build. São 21 testes novos: projeção pública/validação de resposta, revalidação, timeout, cancelamento/troca de token, foco/visibilidade, identidade durante erro transitório, remoção após 401, apresentação somente leitura, foco e callbacks de retry/login, montagem das jornadas por papel, consulta ao abrir perfil e preservação do texto do chat. Falhas de rede/503 e timeout foram exercitados com transporte controlado; não foram provocadas falhas na API local.

Navegador com API local: login de Markus exibiu nome/e-mail/papel corretos; texto digitado no chat sem envio permaneceu após abrir, atualizar e voltar do perfil. Dados pessoais sem campos editáveis (consulta DOM: zero inputs/textareas/contenteditable em main). Nome/papel vieram do servidor. Voltar ao atendimento e sair retornaram às telas esperadas, sem criar conversa ou enviar a mensagem de teste.

Analista: identidade demo existente com as mesmas permissões e token de duração curta de 30 segundos, gerado temporariamente com JwtService e o segredo local sem modificar .env ou configuração de autenticação. Login/perfil reais confirmaram Equipe de suporte, suporte@nexo.example, papel Analista e método Token de analista. Após expirar, Atualizar perfil recebeu 401: dados pessoais sumiram, a navegação foi desabilitada, foco foi ao alerta e Voltar ao login descartou a sessão. Reautenticação com token demo válido permitiu perfil e retorno ao console. Reload voltou ao login. A expiração real foi exercitada com analista; 401 para ambos os papéis também possui testes de jornada controlados. Arquivo temporário de tokens esvaziado; valores não foram registrados nas evidências.

Inspeção visual no viewport efetivo de 1280 px, scrollWidth=1265, sem overflow horizontal. Capturas: [funcionário](validation/evidence/2026-12-12-profile3-employee.jpg), [analista](validation/evidence/2026-12-12-profile3-analyst.jpg) e [sessão expirada](validation/evidence/2026-12-12-profile3-expired.jpg). Esta rodada não comprova breakpoint mobile, conformidade global de acessibilidade ou fidelidade ao protótipo; continuam no aceite da task 4.

Sem mudanças de API, banco, regras de negócio, migrations, dependências ou lockfiles. Não houve cadastro/edição, reset de senha, criação de tickets, chamada paga de IA ou publicação. Evidências do gate local: [pre-push](validation/evidence/2026-12-12-profile3-pre-push.txt). O gate inclui o backend; seus testes não equivalem a repetir a integração real PostgreSQL/Redis nesta rodada.
