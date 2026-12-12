# Arquitetura

## Mapa do código

```text
apps/
  assist/src/
    main.ts                 API HTTP
    worker.ts               processo BullMQ do mesmo serviço
    modules/
      autenticacao/         login demo
      conversa/             histórico e ciclo de atendimento
      agent/                orquestração e cliente HTTP de chamados
    infrastructure/         banco, migrations, filas e validação HTTP
  chamados/src/
    modules/
      chamado/              consulta, preparação e confirmação
      conhecimento/         busca textual de artigos
    infrastructure/         banco, migrations e seed
packages/
  shared/src/               contratos, ambiente e políticas puras
  auth/src/                 JWT e identidades fictícias
  agent/src/                Interpreter e adaptadores Mastra/disabled
.agents/roles/              perfis de desenvolvimento
.cursor/rules/              ponte para instruções canônicas
```

Cada módulo organiza entidades/portas em `domain`, casos de uso em `application/usecases` e implementações em `infrastructure`. Os schemas Zod comuns ficam em `packages/shared/src/contracts`; não criamos DTOs vazios só para reproduzir uma árvore. Quando houver mapeamento específico de uma aplicação, usar `application/dto` e `application/mappers`.

## Fronteiras e fluxo

```mermaid
flowchart LR
  Client[Cliente futuro / HTTP] --> API[Assist API NestJS]
  API --> DB1[(PostgreSQL assist)]
  DB1 --> Outbox[Publicador outbox]
  Outbox --> Redis[(Redis / BullMQ)]
  Redis --> Worker[Assist worker]
  Worker --> DB1
  Worker --> Mastra[Mastra Interpreter]
  Worker -->|HTTP + JWT delegado| Tickets[Chamados API NestJS]
  Tickets --> DB2[(PostgreSQL chamados)]
```

API e worker pertencem ao mesmo serviço e compartilham somente seu banco. Chamados possui banco e credencial diferentes. A inicialização PostgreSQL revoga acesso público e concede conexão por proprietário. Não existe JOIN entre bancos nem dependência do código Assist na implementação de Chamados.

Uma mensagem e seu evento outbox são persistidos na mesma transação. O worker lê lotes sem manter transação ou lock durante a espera por Redis, preserva UUID como `jobId` e marca publicação após o Redis aceitar, desde que a obrigação não tenha sido cancelada. Publicadores concorrentes podem reenviar o mesmo UUID; a deduplicação do broker e do consumidor protege o resultado. Uma queda entre os dois passos pode gerar nova entrega: o consumidor é idempotente por `reply_to` único. PostgreSQL continua sendo a fonte de verdade. Publicados sem resposta e ainda elegíveis são reconciliados: job ausente é republicado com o mesmo ID. Failed exige pedido durável explícito, sem retry automático infinito.

Somente uma mensagem do funcionário pode estar pendente por conversa. O envio usa lock da conversa, contador e chave de idempotência; a mesma chave com outro conteúdo gera 409. Essa política evita respostas fora de ordem sem depender de ordem global da fila.

Inferência ocorre fora da transação. Ao concluir, o worker revalida estado e versão sob lock, impedindo uma resposta do agent após a transferência. Transferência manual cancela outboxes anteriores; devolução ao agent aceita novas mensagens sem reativar jobs antigos. Analistas concorrem pelo mesmo lock e somente o atribuído pode devolver/encerrar uma conversa em atendimento.

## Escrita em chamados

Preparação valida os campos e calcula prioridade. Um rascunho persiste payload, operação (`create`, `update`, `reopen`), ticket alvo, versão e validade de 30 minutos. A confirmação bloqueia por proprietário, confere versão/duplicidade e aplica o snapshot. Repetir confirmação retorna o mesmo ticket. Se o alvo mudou, 409 `DRAFT_STALE` exige novo rascunho; expiração gera `DRAFT_EXPIRED`.

A chave `problemKey` é explícita e comparada exatamente dentro do proprietário; a restrição parcial impede dois abertos com a mesma chave. A conversa gera chave normalizada a partir de título/categoria e reconhece títulos/categorias equivalentes entre os candidatos do próprio dono, pedindo seleção. Ao complementar, preserva chave e descrição anteriores. Identificação semântica de paráfrases continua pendente de avaliação.

## Decisões

| Decisão                               | Motivo / alternativa                                                         | Rever quando                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| pnpm `apps/*` + `packages/*`          | Familiaridade com MoveMT; sem Nx/Turbo adicional                             | Build medido exigir cache/orquestração                       |
| TypeORM + PostgreSQL                  | Padrão conhecido do MoveMT; exceção ao Drizzle genérico do toolkit           | Necessidade real justificar migração                         |
| NestJS + Mastra                       | Nest hospeda aplicação; Mastra atende requisito do PRD e interpreta intenção | Avaliação indicar outro framework permitido                  |
| BullMQ sobre Redis                    | Cliente/consumidor Nest suportados; RabbitMQ não foi copiado                 | Requisitos novos de eventos justificarem                     |
| Um interpretador sem tools de escrita | Custo limitado e regras fora do modelo                                       | Ferramentas confirmáveis passarem nos testes                 |
| JWT HS256 local                       | Configuração curta para desafio; segredo comum permite delegação             | Antes de uso exposto: assimetria e identidade entre serviços |
| Busca textual PostgreSQL              | Evita embeddings e infraestrutura prematura                                  | Conjunto de avaliação demonstrar baixa recuperação           |
| SSE de snapshots                      | Reconexão recupera estado persistido                                         | UX exigir streaming de tokens com controles equivalentes     |

Migrations explícitas e pool limitado a 10 por processo. API e worker mantêm pools separados. Datas persistidas como `timestamptz` e expostas em ISO UTC. Não há migração automática na inicialização.

Referências técnicas consultadas em 26/10/2026: [NestJS/BullMQ](https://docs.nestjs.com/techniques/queues), [Mastra structured output](https://mastra.ai/docs/agents/structured-output), [Mastra Agent](https://mastra.ai/reference/agents/agent). A API efetiva também foi validada contra os tipos instalados no lockfile.

## Jornada e atendimento humano (18/11/2026)

`ConduzirChamadoUseCase` combina fatos extraídos e contexto persistido, pergunta lacunas e chama o gateway de draft. O Mastra produz interpretação estruturada `triage-v2`, sem ferramentas diretas de escrita. Regras e efeitos pertencem aos use cases NestJS.

`conversations.context` guarda campos, seleção e draft ativo; `messages.command` guarda a ação explícita enviada pelo funcionário; `messages.response` guarda blocos tipados para cliente/SSE. O endpoint de comando valida dono, requestId e draft ativo antes de enfileirar. IDs sugeridos por texto de modelo não selecionam nem confirmam tickets.

A confirmação remota usa o endpoint idempotente do legado e ocorre sob lock da conversa, com timeout HTTP de 5 segundos, antes de persistir resultado e limpar contexto. Isso serializa confirmação já autorizada e handoff; a transação não é distribuída entre bancos. Se a resposta/persistência local falhar depois da confirmação remota, a tentativa seguinte usa o mesmo draft e recupera o resultado, sem criar outro ticket. Uma falha sustentada simultânea continua exigindo reconciliação operacional.

A publicação Redis permanece fora de transações com lock, pois sua espera pode exceder o tempo de disponibilidade do banco. SSE encerra na expiração do JWT, inclusive descartando resultados pendentes ao encerrar a assinatura.

Mensagens humanas têm `sender_id` e role `user`/`analyst`; não criam outbox. O endpoint exige waiting/human, o dono para funcionário e atribuição ativa para analista. Consultar tickets de um funcionário pelo console exige conversa human atribuída e delega o proprietário persistido por HTTP; não aceita ownerId arbitrário.

Novas migrations Assist: `ConversationWorkflow1795000000000` e `HumanMessages1795000001000`. O down da segunda recusa apagar dados enquanto houver mensagens de analista.

## Operações e durabilidade (19/11/2026)

Chamados possui ticket_actions, com snapshot do resultado e unicidade por proprietário/requestId. Ações humanas verificam versão e renovam SLA na mesma transação. Assist revalida atribuição sob lock e usa uma delegação de 1 minuto restrita a POST no ticket especificado; o contexto não vem do body. Cada banco continua responsável apenas por suas tabelas.

Assist possui queue_retry_requests e marcadores checked_at/replay_token na outbox. Pedidos de replay são gravados sem acesso a Redis; o publicador aplica retry com ID estável e contador reiniciado. A varredura exclui cancelados, respondidos e estados fora de agent. Contagens da outbox são consultadas por repositório; a inspeção de fila é limitada e retorna estado degradado se o broker não responder. A conexão de inspeção é reciclada/encerrada sem aguardar uma inicialização indisponível.

A paginação principal usa tuplas de criação/id e cursores pertencentes ao mesmo escopo. O snapshot de processamento contém as últimas 100 mensagens, evitando que um atendimento humano longo esconda a mensagem nova do agent.

Testes usam volumes nomeados isolados e Redis AOF. Reinício gracioso preserva dados; down --volumes é aplicado exclusivamente à stack nexo-assist-tests descartável. O compose de desenvolvimento e seus volumes não foram alterados.

## Separação do repositório (21/11/2026)

O backend completo passou para nexo-assist-api/, incluindo apps, packages, configuração, documentação e .env local. Os caminhos deste documento são relativos a essa pasta. O frontend React fica na pasta irmã nexo-assist/, com instalação e lockfile independentes, sem importar os pacotes internos do servidor. O Git permanece no diretório pai. Compose de desenvolvimento fixa name: prova-conhecimento para manter a identidade dos containers e volumes anteriores; testes continuam na stack nexo-assist-tests. Nenhuma migration ou contrato HTTP foi alterado pela reorganização.

## Perfil próprio

GET /auth/me usa JwtAuthGuard e ConsultarPerfilUseCase, validando a identidade contra as fixtures demo. Retorna projeção de id/nome/e-mail/papel, sem token/senha e sem consulta a bancos de outros serviços. Nomes foram adicionados às fixtures; a emissão do login seleciona explicitamente sub, email e role, mantendo claims mínimos. Sem migration ou cadastro persistido de senha.
