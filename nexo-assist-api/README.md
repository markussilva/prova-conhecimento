# Nexo Assist

Backend em desenvolvimento do desafio Nexo Assist: NestJS, TypeScript estrito, monorepo pnpm, PostgreSQL, BullMQ/Redis e interpretação de intenções com Mastra. Estrutura inspirada no MoveMT e documentação adaptada do vibe-coding-toolkit.

Esta entrega prepara o código e o plano de implementação. O desafio completo ainda exige a interface e a evolução dos fluxos conversacionais descritas no [roadmap](docs/roadmap.md).

## Executar localmente

Requer Node.js 24, pnpm 10 e Docker em execução. Na raiz:

```sh
cp .env.example .env
pnpm install --frozen-lockfile
pnpm infra:up
pnpm migration:run
pnpm seed
pnpm start:dev:all
```

Assist: `http://127.0.0.1:3000/api/v1`. Chamados: `http://127.0.0.1:3001/api/v1`. Swagger de cada API: `/docs`. Os serviços HTTP escutam apenas em loopback. Para processos separados, use `start:dev:assist`, `start:dev:worker` e `start:dev:chamados` em três terminais.

O modo padrão `LLM_MODE=disabled` **não chama um modelo**: encaminha mensagens para atendimento humano, mantendo a estrutura testável sem chave ou custo. Para usar Mastra, configure `LLM_MODE=mastra`, `LLM_MODEL` com identificador aceito pelo Mastra e a chave do provedor correspondente no `.env`. Nenhuma chamada paga foi executada na preparação desta base.

Não existe modelo de produção escolhido por benchmark. O adaptador aceita provedores do Mastra; a recomendação inicial é avaliar um modelo econômico com saída estruturada nos cenários de `evals/triage.json`. Registre modelo, resultado e custo antes de escolher. Leia [LLMs](docs/llms.md).

## Primeiro fluxo

```sh
curl -sS http://127.0.0.1:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@nexo.example","password":"demo"}'
```

Use o `accessToken` retornado no header `Authorization: Bearer ...`. Existem também `bruno@nexo.example`, `carla@nexo.example` e `markus@nexo.example`; são dados fictícios. O login aceita qualquer senha não vazia somente em desenvolvimento/teste e é desabilitado em produção. Um analista não pode ser escolhido no corpo do login. Para testes manuais locais de atendimento:

```sh
pnpm --filter @nexo/assist demo:analyst-token
```

O token é uma credencial temporária: não o publique. Os principais contratos estão em [API](docs/api.md), inclusive um exemplo completo de rascunho. Crie uma conversa, envie uma mensagem com `requestId` UUID e acompanhe o histórico por GET ou SSE autenticado. No modo sem modelo, a conversa passará a `waiting` com registro da decisão.

## Arquitetura

- `apps/assist`: API de autenticação demo e conversas; `worker.ts` processa a fila como outro processo do mesmo serviço.
- `apps/chamados`: serviço legado simulado, separado do agent; tickets, rascunhos e central de ajuda.
- `packages/shared`: contratos, validação de ambiente e políticas determinísticas.
- `packages/auth`: JWT e identidades fictícias.
- `packages/agent`: porta de interpretação e adaptador Mastra, sem autoridade de escrita.

Módulos seguem `domain/`, `application/usecases/` e `infrastructure/`, com uma operação por use case. TypeORM foi mantido por familiaridade com MoveMT; usamos migrations explícitas e SQL parametrizado dentro dos repositórios. Cada serviço tem banco e credencial próprios. Não há consulta de dados do outro serviço por SQL.

## O que está nesta base

Login demo com JWT, persistência de conversas, estados e histórico; SSE de snapshots persistidos; limite de 30 mensagens do funcionário; transições de atendimento com responsável; mensagem e outbox na mesma transação; worker BullMQ com retry e jobs falhos retidos; interpretação Mastra estruturada; consulta de artigos e chamados por HTTP; rascunho obrigatório com confirmação idempotente; prioridade e SLA determinísticos; deduplicação por chave explícita e reabertura de resolvidos até 7 dias.

O chat agora coleta campos, conserva contexto, apresenta rascunhos e recebe comandos explícitos de seleção/confirmação/cancelamento. A confirmação está vinculada ao draft ativo da conversa; texto livre como “sim” não autoriza escrita. Complementos preservam a descrição anterior. Impacto crítico transfere antes de consultar o legado.

Há mensagens de atendimento humano, filtros e painel de tickets limitado ao analista atribuído. A interface visual ainda não existe. Transferência/atualização humana com SLA, auditoria, recuperação da fila e paginação estão disponíveis. Matching semântico e avaliação real de IA continuam no [plano](docs/roadmap.md).

## Qualidade e decisões

```sh
pnpm lint:check
pnpm lint:fix
pnpm test
pnpm test:watch
pnpm test:coverage
pnpm check
pnpm format:check
```

ESLint verifica o código TypeScript de todo o monorepo, sem warnings permitidos. Jest com ts-jest executa os testes em ESM, com configuração separada para integração.

Testes automatizados cobrem as políticas de negócio e a orquestração do agent com dependências controladas. A cobertura com limiares é desse núcleo, não de todo o backend. O resultado real da validação fica em [qualidade](docs/quality.md) e no [relatório do backend](docs/validation/backend-validation.md). Os testes de integração real e os três testes de aceite das falhas anteriores estão aprovados; resultados da rodada atual em [progresso do backend](docs/validation/backend-progress-2026-11-18.md). Executar `pnpm test:acceptance` somente com a stack isolada ativa e sem suites concorrentes: o teste de indisponibilidade para e religa o Redis de teste.

As decisões exibidas são intenção, ação executada, confiança declarada pelo modelo, justificativa curta, regras e IDs das fontes reais. Não armazenamos nem expomos raciocínio privado do modelo. A confiança não é uma probabilidade calibrada; limiar é hipótese sujeita a avaliação.

Trade-offs: busca textual PostgreSQL antes de banco vetorial; um interpretador em vez de vários LLMs por mensagem; autorização e escrita fora do modelo; SSE de resultados persistidos em vez de tokens brutos; JWT simétrico para ambiente local; fila Redis com outbox para sobreviver à indisponibilidade do broker. Calendário útil e semântica de duplicidade têm premissas explícitas em [regras](docs/business-rules.md).

Próximas etapas: avaliação do modelo real, refinamento semântico, autenticação de produção, hardening de falhas abruptas e frontend fiel ao protótipo. Deploy e publicação não fazem parte desta preparação.

## Documentação

Para um passo a passo de instalação, primeiro atendimento, padrões de código e testes, siga o [cookbook](docs/cookbook.md).

Comece por [produto](PRODUCT.md), [arquitetura](docs/architecture.md), [casos de uso](docs/use-cases.md), [regras](docs/business-rules.md) e [plano](docs/roadmap.md). As instruções portáveis estão em [AGENTS.md](AGENTS.md), e o índice para assistentes está em [llms.txt](llms.txt).

## Operações e primeira configuração de IA

Analista atribuído pode registrar comment/transfer/resolve no ticket, com versão/idempotência e renovação de SLA. Métricas e pedidos duráveis de retry estão em `/api/v1/operations`. [Contratos](docs/api.md) e [recuperação](docs/operations.md).

`pnpm eval:llm` executa somente preflight sem custo de provedor. O modo live é opt-in e requer chave e orçamento no `.env`; [guia de configuração e modelo sugerido](docs/llm-onboarding.md). Nenhuma chamada paga foi realizada nesta rodada. Evidências atualizadas em [operações do backend](docs/validation/backend-operations-2026-11-19.md).
