# Operações e recuperação do backend — 19/11/2026

## Resultado desta rodada

Implementadas B-14/B-15/B-16 e a parte de paginação/reinício de B-17. Foram aprovados **112 testes únicos: 86 unitários, 23 de integração real e 3 de aceite**. O backend permanece sem avaliação real de IA: o preflight registrou ausência de chave, com **zero requests ao provedor**. Não houve ativação silenciosa de modelo, compra de créditos ou alteração do `.env` do usuário.

## Entregas

- Ações humanas comment/transfer/resolve no legado, com expectedVersion, requestId, snapshot idempotente, auditoria, nota preservada e renovação de SLA na mesma transação.
- Assist só delega ação ao analista atribuído enquanto a conversa está em human. O token interno de 1 minuto é restrito a POST no ticket/rota autorizados; não serve para outros tickets ou para ler outras rotas.
- Funcionário comum não pode usar o endpoint operacional do legado para contornar rascunho/confirmar; outro dono continua sem acesso ao ticket/auditoria.
- Simulação opt-in de 503/atraso, desabilitada por padrão e rejeitada em produção.
- Reconciliação de outbox publicada sem resposta: job ausente é republicado com o mesmo UUID; completed sem resposta é reentregue; failed só recebe novas tentativas após pedido durável explícito.
- Endpoints de métricas e retry para analyst. Retry é commitado no banco antes de depender de Redis; resposta 202 significa requested, não processamento concluído.
- Métricas retornam estado degradado com broker fora e contagens de banco disponíveis. A conexão de inspeção tem espera limitada, é reciclada em falha e fecha sem aguardar inicialização indisponível.
- Paginação por criação/id nas conversas, mensagens e tickets. O worker usa as últimas 100 mensagens, preservando a mensagem atual depois de histórico humano longo.
- Stack de integração com volumes nomeados exclusivos e Redis AOF. Reinício gracioso real preservou histórico, tickets e job pendente.
- Executor de avaliação com preflight sem custo, modo live explícito, limite de casos/tokens/timeout, reserva estimada de orçamento e relatório de intenção, fatos parciais, latência, usage e custo estimado. Invariantes do fluxo completo não são marcadas como aprovadas pela classificação.

## Contratos e dados

Novos endpoints:

- `POST /api/v1/conversations/:id/tickets/:ticketId/actions` — analista atribuído; body `{requestId,expectedVersion,kind,note}`.
- `POST /api/v1/tickets/:id/actions` — somente delegação interna assinada e limitada ao ticket.
- `GET /api/v1/tickets/:id/actions` — auditoria do próprio funcionário, até 100 registros.
- `GET /api/v1/operations/queues` — contagens da outbox/filas e metadados de até 50 failed jobs, sem texto de usuário/erro bruto de provedor.
- `POST /api/v1/operations/messages/:id/retry` — analyst, body `{requestId}`, status 202 após pedido durável.
- Query `limit`/`before` nas conversas, histórico e listagem de tickets; limites 1..100 com cursores dentro do mesmo escopo.

Migrations novas, aplicadas localmente: `TicketActions1795000002000` em Chamados e `QueueRecovery1795000003000` em Assist. Nenhuma migration antiga foi editada e nenhum volume de desenvolvimento foi apagado. `infra:test:down` agora remove explicitamente os volumes da stack descartável nexo-assist-tests; não usar essa stack para dados de trabalho.

## Validações e evidências

| Comando                                    | Resultado                                                                     | Evidência                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| `pnpm check`                               | ESLint, tipos de produção/testes, 86 testes em 11 suítes e build aprovados    | [Saída](evidence/2026-11-19-check.txt)               |
| `pnpm test:coverage`                       | 100% de linhas/statements/funções e 93,40% de branches no recorte selecionado | [Saída](evidence/2026-11-19-coverage.txt)            |
| `pnpm test:integration`                    | 23 aprovados, com PostgreSQL/Redis/HTTP reais e reinício dos containers       | [Saída](evidence/2026-11-19-integration.txt)         |
| `pnpm test:acceptance --detectOpenHandles` | 3 aprovados; comando concluiu sem lista de handles abertos                    | [Saída](evidence/2026-11-19-acceptance.txt)          |
| `pnpm format:check`                        | Aprovado                                                                      | [Saída](evidence/2026-11-19-format.txt)              |
| `pnpm eval:llm`                            | Preflight executado; blocked por provider_key_missing; zero requests          | [JSON](evidence/2026-11-19-llm-preflight.json)       |
| `pnpm migration:run`                       | Executado nos bancos locais, sem erro                                         | Migrations explícitas, sem execução em build/request |

O recorte de cobertura foi ampliado com os use cases operacionais e a autorização da ação de ticket, mantendo os limiares existentes. Não inclui toda a infraestrutura, SQL/transportes ou o executor live; não representa cobertura global do backend.

### Cenários adicionais comprovados

- Um analista atribuído responde, transfere e resolve; retry concorrente da mesma ação retorna mesmo ID/versão, conflito não renova SLA duas vezes e outro usuário/ticket/analista é rejeitado.
- Histórico de ações mantém notas e identidade; funcionário alheio recebe 404.
- Modo unavailable gera 503; delay causa timeout real do cliente; modo normal é restaurado; configuração de produção rejeita simulação.
- Paginação sem repetição de IDs e sem acesso por cursor alheio/desconhecido; a mensagem atual entra no contexto do worker depois de mais de 100 mensagens anteriores.
- Outbox publicada cujo job não existe foi recuperada com o mesmo UUID e uma única resposta.
- Um job esgotou tentativas e teve falha de persistência simulada no fallback; pedido operacional auditado permitiu recuperar sem nova identidade de evento; mensagem já respondida não pode ser reativada.
- PostgreSQL e Redis foram reiniciados juntos, graciosamente: histórico, número de tickets e job pendente continuaram presentes.
- Redis realmente parado: métricas retornaram available=false; pedido de retry foi persistido e handoff manual continuou disponível.

Durante a implementação, a checagem de encerramento revelou espera indevida ao fechar uma conexão de métricas que não tinha inicializado. Foi corrigida com encerramento explícito da conexão e reciclagem em falha; o aceite com detectOpenHandles foi repetido e concluiu. Não foi utilizado forceExit para ocultar o problema.

## IA: orientação e pendência concreta

Sugestão documentada: OpenAI GPT-5.4 mini com US$ 1 para a rodada inicial, ainda sem autorização/configuração para execução paga. [Guia de primeira configuração](../llm-onboarding.md). A sugestão usa a documentação oficial; não é resultado de benchmark do desafio.

O preflight pode ser repetido sem custo de provedor. Live exige chave no `.env`, orçamento explícito e `pnpm eval:llm:live`. O custo é estimado com preços configurados e usage; o mecanismo não é um hard cap de faturamento da conta. O relatório do runner distingue classificação/fatos parciais dos invariantes de fluxo que não executou.

Continuam pendentes B-05 e as avaliações reais da fase 5: qualidade da interpretação/extracão, matching semântico, aplicabilidade dos artigos, custo e latência reais. B-17c mantém hardening adicional de falhas abruptas/energia/disco e failover. Reinício gracioso não comprova tolerância a todos esses cenários. A falha de banco durante fallback foi injetada no teste; não foi uma interrupção real de conexão durante commit.

Não houve frontend, deploy, commit, CI, Sonar ou revisão independente por outro agente nesta rodada. Os resultados comprovam o escopo testado, não a conformidade integral do desafio com LLM real.
