# Plano de implementação

## Fase 1 — fundação backend (esta entrega)

- [x] Analisar PRD e padrões locais do MoveMT/toolkit.
- [x] Monorepo pnpm, TypeScript estrito e NestJS.
- [x] Dois proprietários de dados: Assist e Chamados.
- [x] Políticas de prioridade, SLA, estados e limite de mensagens.
- [x] JWT demo, isolamento por dono e lifecycle do atendimento.
- [x] Migrations e seed com funcionários, sete artigos e tickets variados.
- [x] Outbox, BullMQ/Redis, consumidor idempotente e retry limitado.
- [x] Porta Mastra com saída estruturada e modo disabled explícito.
- [x] Leitura por HTTP entre serviços e endpoints de draft/confirm.
- [x] Testes do núcleo, documentação, regras e perfis de agentes.
- [x] Executar integração real com PostgreSQL/Redis: 17 testes aprovados na rodada de 18/11/2026.
- [x] B-01: corrigir F-01/F-02/F-03 e classificação do seed; testes de aceite e seed aprovados em 18/11/2026.

Saída: base compilável e revisável, com fronteiras e limitações explícitas. Evidências atualizadas em `quality.md`.

## Fase 2 — completar jornada conversacional

Dependências de infraestrutura validadas. Avaliação com modelo real continua separada; a lógica de aplicação foi exercitada com interpretação controlada.

- [x] B-02: persistir contexto, campos coletados, seleção e rascunho por conversa.
- [x] B-03: perguntar campos faltantes com opções tipadas e preservar fatos entre mensagens.
- [x] B-04: consultar somente chamados do dono; comparar chave/título/categoria normalizados e pedir seleção explícita de candidatos.
- [ ] B-05: avaliar matching semântico para formulações diferentes e relevância da central de ajuda com modelo real. A comparação atual é determinística, não semântica.
- [x] B-06: executar preparação/confirmação por casos de uso e cliente HTTP; modelo extrai fatos, sem autoridade de escrita.
- [x] B-07: vincular confirmação ao draft ativo e à mensagem/conversa, com cancelamento, expiração, conflito e retry idempotente.
- [x] B-08: complementar preservando descrição e chave; reabertura até 7 dias pelo serviço de chamados; fora da janela indicar novo chamado.
- [x] B-09: encaminhar impacto crítico mesmo com campos incompletos, antes de depender do legado.
- [x] B-10: contratos para cards, seleção, perguntas rápidas, rascunho e confirmação, retornados no histórico e no SSE.

Aceite executado: abertura com duas mensagens, confirmação uma vez sem chamar LLM, atualização preservando descrição, cancelamento, expiração e encaminhamento crítico em integração real. A reabertura temporal também possui testes do endpoint e políticas unitárias. Próximo aceite: avaliação de linguagem natural com provedor escolhido.

## Fase 3 — console e resiliência

- [x] B-11: mensagens do funcionário e analista durante atendimento humano, com autoria/idempotência e sem enfileirar inferência.
- [x] B-12: filtros por estado e analista; painel dos tickets do funcionário limitado ao analista atribuído enquanto atende.
- [x] B-13: concorrência de claim, descarte de resposta tardia, cancelamento de jobs antigos e falha real HTTP 503 com retry limitado.
- [x] B-14: transferência de ticket no legado e atualização humana do ticket com renovação do SLA — comment/transfer/resolve com auditoria, versão e idempotência; mensagem no chat continua separada.
- [x] B-15: simulação opt-in de atraso/503 no legado, bloqueada em produção e validada com timeout real do cliente.
- [x] B-16: reconciliação após perda do Redis, reprocessamento operacional de failed jobs e métricas de fila/outbox.
- [x] B-17a: paginação de conversas, mensagens e tickets, mantendo ownership e contexto recente do agent.
- [x] B-17b: reinício gracioso real de PostgreSQL/Redis com histórico, tickets e job pendente preservados; fallback com falha de persistência simulada e retry operacional validado.
- [ ] B-17c: hardening adicional de falhas abruptas de disco/energia, failover e interrupções durante commit (não comprovado pelo restart gracioso).

Aceite executado: somente analista atribuído responde/consulta painel; funcionário distinto não acessa; mensagens humanas não geram outbox; agent segue pausado. Redis parado não bloqueia transferência manual. Tickets têm bancos/credenciais próprios.

## Fase 4 — interface do Anexo C

Estrutura React/TypeScript/Vite criada em `../nexo-assist` em 21/11/2026, com lint/Jest e camadas definidas. Fundação evoluída com login, perfil e atendimento inicial HTTP/polling. Console de consulta e ações humanas implementados. SSE no cliente e aceite dos fluxos com modelo real permanecem pendentes; evidências do frontend estão em `../nexo-assist/docs/quality.md` (caminho a partir da raiz backend).

Login, chat, cards/draft/confirmação, ações acima da resposta, detalhe legível de decisões, console de conversas e atendimento. Conferir protótipo Pencil referenciado no PDF antes de desenhar; não inferir layout pela extração textual. Responsividade, foco, estados de loading/erro e reconexão SSE fazem parte do aceite.

## Fase 5 — avaliação e entrega do desafio

Dataset factual + adversarial, avaliações repetidas com modelo real, custo e latência por conversa; README final e decisões/trade-offs atualizados. Revisão de segurança, autenticação para exposição externa e limites de uso. GitHub e deploy somente se solicitados; PRD pede entregáveis, mas a solicitação atual é preparar o projeto local.

## Próxima ação

Executar avaliação real de IA para B-05/fase 5 após configurar chave e autorizar orçamento. Sugestão documentada: GPT-5.4 mini, US$ 1 para a rodada inicial; somente preflight foi executado. Manter B-17c como hardening adicional. Evidências atuais em `validation/backend-operations-2026-11-19.md`; a rodada anterior permanece como registro histórico em `validation/backend-validation.md`.
