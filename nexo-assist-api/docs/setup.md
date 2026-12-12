# Setup e ferramentas

Node 24 e pnpm 10.34.0; versões resolvidas em `pnpm-lock.yaml`. Dependências locais do projeto, sem instalação automática de plugins, clientes de IA, hooks ou ferramentas globais. O toolkit foi usado como referência documental, sem executar seu bootstrap voltado a Next.js.

## Preparar e executar

Após a reorganização, entre em `nexo-assist-api` antes de executar os comandos deste guia. `.env`, Compose e workspace pnpm ficam nessa pasta; frontend é um projeto independente em `../nexo-assist`. Reinicie watchers/terminais que apontem para o caminho anterior.

Os seis comandos do README instalam, iniciam PostgreSQL/Redis, aplicam migrations explicitamente e iniciam APIs/worker. Antes, garantir Docker ativo e portas 3000, 3001, 5432 e 6379 livres. `.env.example` usa credenciais **somente locais**, portas em loopback e nenhum segredo de provedor. Copiar para `.env` e gerar segredo JWT próprio antes de compartilhar ambiente.

Os scripts `tsx` passam `--tsconfig ../../tsconfig.base.json`. O `include` de cada aplicação cobre só `src`, então sem esse arquivo o esbuild não aplica `experimentalDecorators` aos pacotes importados pelo export `development` e recusa decorators de parâmetro do Nest.

`pnpm infra:down` preserva volumes. O script de criação de bancos roda apenas na primeira inicialização de um volume PostgreSQL vazio. Se o volume já existe com configuração diferente, investigar e aplicar ajuste deliberado; não apagar dados automaticamente. Nunca usar `docker compose down -v` como correção genérica.

Migrations são mantidas por serviço, em `infrastructure/database/migrations`. `pnpm migration:run` aplica ambas, em sequência e com transação por serviço. Não existe transação distribuída entre os dois bancos. Seed é idempotente por artigo e problema do funcionário e não apaga dados existentes. Não usar seed em produção.

## Verificações

`pnpm check` executa lint, tipos, testes e build. `pnpm format:check` é separado. `pnpm test:coverage` mede as políticas e a orquestração explicitamente listadas no Jest; os limiares não significam cobertura total do sistema.

## Clientes e memória

`AGENTS.md` é o índice portátil; `CLAUDE.md` referencia esse arquivo. `.cursor/rules` contém somente pontes para as fontes canônicas. `.agents/roles` possui perfis portáveis em Markdown; `.cursor/agents` fornece entradas no formato observado no MoveMT, sem descoberta pelo cliente verificada nesta sessão. Nenhuma configuração de agente altera o modelo/autenticação do cliente. `llms.txt` facilita descoberta, sem habilitar APIs ou modelos. Não há memória externa, grafo Graphify ou dependência de Context7 instalada. Recuperação de contexto: ler índice e documentos relevantes a cada tarefa, conferindo o código antes de confiar em decisões antigas.

## Fontes e adaptações

Consultados localmente: `sedec-movemt-api` (pnpm workspaces, módulos, use cases, repositórios, fronteiras de serviço e outbox) e `vibe-coding-toolkit` (manifest documental, instruções portáveis, qualidade e continuidade). Não foram copiados credenciais, domínios internos, regras de Corridas ou RabbitMQ.

Consultadas em 26/10/2026: [NestJS queues](https://docs.nestjs.com/techniques/queues), [Mastra structured output](https://mastra.ai/docs/agents/structured-output), [Mastra Agent](https://mastra.ai/reference/agents/agent). Sem Context7 disponível, documentação oficial e tipos instalados foram a referência. O adaptador usa `Agent.generate`, schema validado, timeout e orçamento de saída. TypeORM substitui a sugestão genérica de Drizzle do toolkit para seguir a preferência do usuário por MoveMT. Nenhum modelo de aplicação foi selecionado ou chamado silenciosamente.

## Lint e Jest

ESLint + typescript-eslint validam os fontes TypeScript de todos os workspaces, sem warnings. `pnpm lint:check` verifica; `pnpm lint:fix` corrige problemas corrigíveis. Prettier permanece uma verificação separada.

Jest 30 + ts-jest usam `jest.config.mjs`; integração usa `jest.integration.config.mjs`. Os scripts iniciam Node com `--experimental-vm-modules` para preservar ESM, conforme a [documentação oficial do Jest](https://jestjs.io/docs/30.0/ecmascript-modules). Esse modo pode emitir aviso experimental do Node. Os aliases resolvem os pacotes internos diretamente para os fontes, e o typecheck dos testes continua sendo executado por TypeScript separadamente.

## Atualização do backend em 18/11/2026

Executar `pnpm migration:run` antes de reiniciar os processos ao atualizar esta versão: há duas migrations novas no Assist para contexto, comandos/blocos de resposta e autoria de mensagens humanas. Foram aplicadas nos bancos locais nesta sessão. Não há mudança de dependências ou necessidade de recriar volumes. O down de mensagens humanas preserva segurança dos dados e recusa execução se houver role analyst persistida.

## Atualização de operações em 19/11/2026

Executar `pnpm migration:run`: migrations TicketActions e QueueRecovery, já aplicadas localmente nesta sessão. `LEGACY_SIMULATION` e `LEGACY_DELAY_MS` são opcionais e desligados por padrão. Integração usa volumes próprios descartáveis para permitir restart; `pnpm infra:test:down` remove esses volumes, sem tocar nos volumes de desenvolvimento.

Primeira configuração de modelo e custos: [guia de IA](llm-onboarding.md). `pnpm eval:llm` é preflight sem rede paga; `pnpm eval:llm:live` é opt-in e exige chave/orçamento. Não executar live por simples instalação.

## Conta local de Markus

Usuário demo `markus@nexo.example` (Markus Silva), papel `employee`, ID estável `00000000-0000-4000-8000-000000000004`. Pode entrar pelo frontend com qualquer senha não vazia, por exemplo `demo`. A identidade é uma fixture em `packages/auth/src/index.ts`, não um cadastro de senha em banco. Não requer migration ou seed e não recebe os tickets das outras contas. Login demo continua bloqueado em produção.
