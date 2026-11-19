# Cookbook do Nexo Assist

Receitas para entender o código, levantar o backend e desenvolver no projeto. Execute os comandos na raiz do monorepo, salvo indicação contrária.

## 1. Entenda o que estamos construindo

O Nexo Assist é um atendimento de TI por chat. O funcionário consulta orientações e seus chamados, fornece informações e confirma um rascunho antes de criar ou alterar um chamado. Quando necessário, a conversa passa para um analista, com histórico e contexto.

O backend possui dois serviços e um worker:

| Componente     | Responsabilidade                                              | Endereço local                 |
| -------------- | ------------------------------------------------------------- | ------------------------------ |
| Assist API     | Login demo, conversas, atendimento humano e operações da fila | `http://127.0.0.1:3000/api/v1` |
| Assist worker  | Consome jobs e conduz a triagem assíncrona                    | Sem porta HTTP própria         |
| Chamados API   | Chamados, rascunhos, confirmação, SLA e conhecimento          | `http://127.0.0.1:3001/api/v1` |
| PostgreSQL     | Dados persistidos, em bancos separados por serviço            | `127.0.0.1:5432`               |
| Redis / BullMQ | Fila de processamento                                         | `127.0.0.1:6379`               |

Stack: Node.js 24, pnpm 10.34.0, NestJS, TypeScript estrito, TypeORM, PostgreSQL, BullMQ, Redis, Zod, Mastra, ESLint e Jest. A organização segue a experiência do MoveMT, com práticas documentais adaptadas do vibe-coding-toolkit.

A interface ainda será implementada. Avaliação com modelo real, matching semântico e hardening de falhas abruptas têm pendências no [roadmap](docs/roadmap.md). O status funcional está na [matriz do PRD](docs/prd-traceability.md); evidências de testes ficam em [qualidade](docs/quality.md).

## 2. Primeira execução: do zero ao backend ativo

### Passo 1 — confira os pré-requisitos

Instale Node.js 24, pnpm 10.34.0 e Docker com Docker Compose. Abra o Docker antes de continuar.

```sh
node --version
pnpm --version
docker info
docker compose version
```

Resultado esperado: Node `v24.x`, pnpm `10.34.0` e Docker respondendo. As portas 3000, 3001, 5432 e 6379 precisam estar disponíveis.

### Passo 2 — prepare o ambiente

Na primeira execução, copie o modelo. Se `.env` já existir, preserve-o e compare apenas as variáveis novas com `.env.example`.

```sh
cp .env.example .env
pnpm install --frozen-lockfile
```

O `.env` local contém URLs dos bancos, Redis, portas, segredo JWT e configuração de IA. Gere um segredo para substituir `JWT_SECRET` no arquivo:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Mantenha inicialmente:

```dotenv
LLM_MODE=disabled
LEGACY_SIMULATION=off
LEGACY_DELAY_MS=0
```

Nesse modo não há chamada paga de IA. Mensagens enviadas ao agent são encaminhadas ao atendimento humano; isso permite exercitar a infraestrutura, mas não demonstra triagem por modelo real.

### Passo 3 — suba PostgreSQL e Redis

```sh
pnpm infra:up
docker compose ps
```

Espere os dois containers ficarem saudáveis. Este comando sobe a infraestrutura, não as APIs.

### Passo 4 — aplique migrations e carregue os exemplos

```sh
pnpm migration:run
pnpm seed
```

Migrations criam/evoluem as tabelas de cada serviço. O seed carrega artigos e chamados fictícios; as identidades demo são definidas no código de autenticação. O seed é idempotente e não deve ser usado em produção.

Não é necessário recriar os volumes a cada execução. Migrations pendentes são aplicadas explicitamente, antes de iniciar as aplicações.

### Passo 5 — inicie o backend

```sh
pnpm start:dev:all
```

Deixe esse terminal aberto. O comando executa Assist API, Assist worker e Chamados API com observação de arquivos.

Abra em outro terminal ou navegador:

- Assist Swagger: <http://127.0.0.1:3000/docs>.
- Chamados Swagger: <http://127.0.0.1:3001/docs>.

Se precisar depurar os processos separadamente, use um comando em cada um de três terminais, em vez de `start:dev:all`:

```sh
pnpm start:dev:assist
pnpm start:dev:worker
pnpm start:dev:chamados
```

Não execute as duas formas simultaneamente: isso duplica processos e pode ocupar as mesmas portas.

## 3. Faça seu primeiro atendimento sem IA paga

### Passo 1 — obtenha um token de funcionário

```sh
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@nexo.example","password":"demo"}'
```

Copie o `accessToken` retornado para uma variável do seu terminal:

```sh
export TOKEN='COLE_O_ACCESS_TOKEN_AQUI'
```

Outros funcionários fictícios: `bruno@nexo.example` e `carla@nexo.example`. O login demo aceita senha não vazia em desenvolvimento/teste e é bloqueado em produção.

### Passo 2 — crie uma conversa

```sh
curl -sS -X POST http://127.0.0.1:3000/api/v1/conversations \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Copie o `id` da conversa retornada:

```sh
export CONVERSATION_ID='COLE_O_ID_DA_CONVERSA_AQUI'
export REQUEST_ID="$(node -p 'crypto.randomUUID()')"
```

### Passo 3 — envie uma mensagem

```sh
curl -sS -X POST "http://127.0.0.1:3000/api/v1/conversations/$CONVERSATION_ID/messages" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"requestId\":\"$REQUEST_ID\",\"content\":\"Minha VPN não conecta.\"}"
```

O retorno 202 confirma o recebimento, não a conclusão do processamento. Para repetir esse mesmo envio após uma falha de rede, reutilize `REQUEST_ID` e conteúdo. Para uma mensagem nova, gere outro UUID.

### Passo 4 — consulte o resultado

```sh
curl -sS "http://127.0.0.1:3000/api/v1/conversations/$CONVERSATION_ID" \
  -H "Authorization: Bearer $TOKEN"
```

Se necessário, repita após o worker processar. Com `LLM_MODE=disabled`, espere uma resposta de encaminhamento e estado `waiting`.

Para acompanhar snapshots por SSE:

```sh
curl -N "http://127.0.0.1:3000/api/v1/conversations/$CONVERSATION_ID/events" \
  -H "Authorization: Bearer $TOKEN"
```

Encerre o acompanhamento com `Ctrl+C`. A conexão termina quando o JWT expira; reconecte com um token válido.

### Passo 5 — assuma como analista

Gere a credencial demo local:

```sh
pnpm --filter @nexo/assist demo:analyst-token
```

Copie somente o token emitido:

```sh
export ANALYST_TOKEN='COLE_O_TOKEN_DO_ANALISTA_AQUI'
curl -sS -X POST "http://127.0.0.1:3000/api/v1/conversations/$CONVERSATION_ID/transitions" \
  -H "Authorization: Bearer $ANALYST_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"action":"claim"}'
```

A conversa passa de `waiting` para `human`. O analista atribuído pode responder por `POST /conversations/:id/human-messages`, enviando `{requestId,content}`. Essas mensagens não geram inferência. Para devolver ao agent, use a transição `release`; para encerrar, `close`, respeitando estado e atribuição.

Os exemplos completos de rascunho, confirmação, ações de tickets e paginação estão em [contratos HTTP](docs/api.md). Tokens são credenciais: não os salve em documentação ou commits.

## 4. Encontre cada responsabilidade no código

```text
apps/
  assist/src/
    main.ts                       Entrada da API
    worker.ts                     Entrada do consumidor BullMQ
    modules/
      autenticacao/               Login demo
      conversa/                   Histórico e ciclo do atendimento
      agent/                      Orquestração da triagem
      operacoes/                  Métricas e pedidos de reprocessamento
    infrastructure/database/      Conexão e migrations do Assist
  chamados/src/
    modules/
      chamado/                    Tickets, drafts, confirmação e auditoria
      conhecimento/               Busca de artigos
    infrastructure/database/      Conexão, migrations e seed do legado
packages/
  shared/src/                     Contratos Zod, ambiente e políticas puras
  auth/src/                       JWT, guard e identidades demo
  agent/src/                      Interpretador e adaptadores de IA
```

Dentro de um módulo:

```text
modules/<dominio>/
  domain/                         Entidades e portas (interfaces/abstrações)
  application/usecases/           Uma operação por classe
  infrastructure/controllers/    HTTP, autenticação, validação e delegação
  infrastructure/repositories/   SQL e persistência
  <dominio>.module.ts             Composição e injeção de dependências
```

Exemplo real para estudar: `apps/chamados/src/modules/chamado/application/usecases/operar-chamado.usecase.ts`, a porta em `domain/repositories/chamado.repository.ts` e sua implementação em `infrastructure/repositories/postgres-chamado.repository.ts`.

Fluxo de uma mensagem: API autentica → use case grava mensagem e outbox na mesma transação → publicador envia o UUID ao Redis → worker interpreta e aplica regras → gateways consultam Chamados por HTTP autenticado → resposta é persistida → GET/SSE entrega o estado.

PostgreSQL é a fonte de verdade. Redis transporta jobs; o modelo extrai intenção/fatos. A autorização e os efeitos de escrita pertencem à aplicação.

## 5. Receita para implementar uma funcionalidade

1. Leia [produto](PRODUCT.md), [arquitetura](docs/architecture.md), as [regras](docs/business-rules.md) relevantes e o [roadmap](docs/roadmap.md). Consulte também o `AGENTS.md` do serviço alterado.
2. Defina entrada, saída, identidade autorizada, erros e comportamento de repetição. Reaproveite contratos existentes; contratos compartilhados ficam em `packages/shared/src/contracts`.
3. Crie uma classe em `application/usecases`, com nome da operação, como `ConsultarFilasUseCase`. Uma operação por classe; não crie um Domain Service apenas para espelhar cada use case.
4. Se houver acesso externo ou persistência, defina a porta em `domain` e implemente em `infrastructure`. Mantenha SQL parametrizado nos repositórios.
5. No controller, autentique, valide e delegue ao use case. Não coloque regra de negócio ou SQL no controller.
6. Registre providers e bindings no módulo NestJS correspondente. Pacotes não devem importar aplicações.
7. Escreva testes para o comportamento relevante: regra, permissão, conflito, repetição e falha de dependência, conforme a alteração.
8. Execute as verificações da receita seguinte e atualize o documento responsável.

### Regras que não podem se perder

- Identidade e proprietário vêm do JWT/contexto persistido, nunca do body ou do texto do LLM. Toda consulta e mutação de ticket inclui o proprietário.
- Assist não consulta o banco de Chamados. Use gateway HTTP autenticado; cada serviço controla seus dados.
- Criar/alterar chamado pelo fluxo conversacional exige rascunho exibido e confirmação explícita do draft ativo. Texto livre como “sim” não autoriza escrita.
- Preserve transações, idempotência, versão esperada e UUID estável do job. Retentativa não pode criar outra resposta ou outro ticket.
- Estados do atendimento: `agent → waiting → human → agent`, ou encerramento de waiting/human. Não processe resposta automática tardia após handoff.
- Não mantenha locks de banco durante espera pelo Redis. Siga o padrão de outbox existente.
- Não registre prompts, corpos completos, tokens ou chaves nos logs.
- Mudança de prompt exige revisar os cenários de `evals/triage.json`. Teste determinístico não comprova qualidade de um modelo real.

### Se precisar mudar o banco

Crie a migration no serviço dono dos dados, em `src/infrastructure/database/migrations`, com `up` e `down`. Registre-a no data source conforme as migrations existentes. Avalie preservação dos dados também no rollback.

```sh
pnpm migration:run
```

Não use `synchronize`, migration no build ou migration durante request. Não existe transação distribuída entre os dois bancos.

## 6. Receita de verificação antes de entregar

### Verificação habitual

```sh
pnpm check
pnpm format:check
```

`check` executa lint, tipos, testes unitários e build. Formatação é separada. Para corrigir apenas os arquivos que editou:

```sh
pnpm exec prettier --write cookbook.md
```

Para trabalhar em código e testes de forma mais direcionada:

```sh
pnpm lint:check
pnpm lint:fix
pnpm test:watch
pnpm test:coverage
```

`lint:fix` altera arquivos. A cobertura mede o núcleo selecionado na configuração Jest, não todo o backend.

### Integração real e aceite

Use a stack exclusiva de testes. Execute as suites em sequência, pois testes de falha param e reiniciam dependências.

```sh
pnpm infra:test:up
pnpm test:integration
pnpm test:acceptance
pnpm infra:test:down
```

`infra:test:down` remove os volumes descartáveis da stack de testes. Essa limpeza é intencional e não deve ser copiada para o ambiente de desenvolvimento. Esses testes validam PostgreSQL/Redis e fluxos com interpretação controlada; avaliação de linguagem natural real é outra etapa.

Registre o que efetivamente rodou e eventuais falhas em [qualidade](docs/quality.md), com evidências quando necessário. Configuração escrita não equivale a integração comprovada.

## 7. Receita para configurar IA depois

Primeiro siga o [guia de IA](docs/llm-onboarding.md). A recomendação inicial é avaliar `openai/gpt-5.4-mini`; ela ainda não é uma escolha comprovada por benchmark do projeto.

```sh
pnpm eval:llm
```

Esse comando executa preflight, sem chamada paga. Para uma avaliação real, configure chave e orçamento no `.env`, revise os preços e então execute conscientemente:

```sh
pnpm eval:llm:live
```

Avaliação live e uso no chat são configurações diferentes. Para o chat chamar o modelo, é necessário configurar `LLM_MODE=mastra`, `LLM_MODEL` e a chave do provedor, e reiniciar os processos. O limite do avaliador é uma estimativa local, não um teto garantido de cobrança do provedor. Não exponha a chave no chat ou nos logs.

## 8. Receita para resolver problemas comuns

### PostgreSQL recusando conexão em 127.0.0.1:5432 ou ::1:5432

`ECONNREFUSED` significa que não houve conexão com o servidor no endereço/porta informados. Primeiro verifique a infraestrutura:

```sh
docker compose ps
docker compose logs --tail=50 postgres
pnpm infra:up
```

Confira no `.env` se `ASSIST_DATABASE_URL` e `CHAMADOS_DATABASE_URL` usam a porta publicada pelo Compose. Se outro PostgreSQL ocupa 5432, resolva o conflito ou ajuste explicitamente o mapeamento e as duas URLs. Depois aplique migrations e reinicie o backend.

Erro de senha ou banco inexistente é diferente de conexão recusada. A criação inicial de bancos roda somente em volume vazio; trocar credenciais no `.env` não atualiza automaticamente usuários de um volume existente. Investigue a configuração preservando os dados.

### Mensagem aceita, mas sem resposta

Confira o terminal do worker, PostgreSQL e Redis. Se iniciou somente a API, inicie também `pnpm start:dev:worker`. Com token de analista, consulte `GET /api/v1/operations/queues` na Assist API.

Jobs ausentes e ainda elegíveis são reconciliados com o mesmo ID. Jobs failed exigem pedido explícito de retry; não há retry infinito. Use o [runbook de operações](docs/operations.md), que descreve `POST /operations/messages/:id/retry` e seus pré-requisitos. Retorno 202 do retry significa pedido persistido, não processamento concluído.

### Porta 3000 ou 3001 ocupada

Verifique se já existe `start:dev:all` ou outra instância das APIs em execução. Encerre o processo correto com `Ctrl+C` antes de iniciar outra instância. Se mudar `CHAMADOS_PORT`, ajuste também `CHAMADOS_API_URL`.

### IA não responde com uma triagem

Confira `LLM_MODE`. Em `disabled`, encaminhamento humano é o comportamento esperado. Em `mastra`, verifique modelo/chave sem imprimi-los e consulte o guia de IA. Simulações do legado devem ficar em `off` para o uso normal.

### Quero parar e voltar amanhã

Encerre APIs/worker com `Ctrl+C` e pare a infraestrutura:

```sh
pnpm infra:down
```

Os volumes de desenvolvimento são preservados. Para voltar:

```sh
pnpm infra:up
pnpm migration:run
pnpm start:dev:all
```

Não é necessário copiar `.env`, reinstalar dependências ou executar seed a cada reinício. Após atualizar o código, instale pelo lockfile caso as dependências tenham mudado. Não use `docker compose down -v` como solução genérica: ele remove volumes e pode apagar seus dados locais.

## 9. Onde documentar uma mudança

| Assunto                            | Documento responsável                              |
| ---------------------------------- | -------------------------------------------------- |
| Objetivo e escopo                  | [PRODUCT.md](PRODUCT.md)                           |
| Fronteiras e decisões técnicas     | [Arquitetura](docs/architecture.md)                |
| Regras do atendimento              | [Regras de negócio](docs/business-rules.md)        |
| Contratos HTTP                     | [API](docs/api.md)                                 |
| Pendências e próximas fases        | [Roadmap](docs/roadmap.md)                         |
| Verificações e limites comprovados | [Qualidade](docs/quality.md)                       |
| Recuperação e operação de filas    | [Operações](docs/operations.md)                    |
| Perfis e trabalho com assistentes  | [Agentes](docs/agents.md) e [AGENTS.md](AGENTS.md) |

Este cookbook explica o caminho prático. Mantenha status, regras e decisões nos documentos responsáveis, evitando versões divergentes da mesma informação.
