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
