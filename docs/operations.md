# Operação local e recuperação

## Inicialização e migrations

Seguir README. `pnpm migration:run` aplica as migrations de cada banco explicitamente. Redis usa AOF e noeviction. `pnpm infra:down` preserva os volumes de desenvolvimento; não apagar volumes para corrigir indisponibilidade.

Migrations desta rodada: `TicketActions1795000002000` em Chamados (auditoria/idempotência das ações humanas) e `QueueRecovery1795000003000` em Assist (checagem/replay e pedidos duráveis de retry). Ambas foram aplicadas nos bancos locais nesta sessão.

## Falhas, reconciliação e retry

Uma mensagem aceita já existe no PostgreSQL com outbox. O publicador não segura locks enquanto espera Redis. Além de publicar pendentes, ele reavalia registros sem resposta, não cancelados e com conversa em agent. A checagem de publicados roda em lotes de 20, com intervalo de elegibilidade de 10s; o prazo total depende do tamanho do backlog e da disponibilidade do broker.

Se o job desapareceu do Redis, republica o mesmo UUID/jobId. Se completed não tem resposta persistida, tenta novamente a entrega. Um job failed não ganha novas tentativas automaticamente: exige pedido explícito do operador. O consumidor continua verificando cancelamento, estado/versão e resposta anterior. Isso também protege uma mensagem confirmada cujo resultado remoto já tenha sido gravado: confirmação reaproveita o mesmo draft idempotente.

Há três tentativas por processamento, com backoff exponencial a partir de 1s. Esgotamento tenta salvar resposta de indisponibilidade e transferir ao humano; falha sustentada do banco pode impedir esse fallback. Nesse caso, depois de recuperar o banco, o operador pode solicitar retry da mensagem ainda em agent e sem resposta. Uma conversa já transferida ou mensagem respondida não será reprocessada; deve seguir atendimento humano ou nova interação legítima.

## Endpoints operacionais

Todos exigem JWT de analista neste desafio local. A separação de papéis de operação mais granular pertence à preparação para produção.

- `GET /api/v1/operations/queues`: contagens da outbox, contagens BullMQ e até 50 jobs falhos (somente ID/tentativas/data, sem texto do usuário ou erro bruto de provedor).
- `POST /api/v1/operations/messages/:messageId/retry`: body `{requestId: UUID}`; grava pedido auditado em PostgreSQL e retorna 202 com status requested, mesmo se Redis estiver fora. Repetir o mesmo requestId retorna o mesmo pedido. Outro payload/ator para a mesma chave dá 409.

A resposta 202 confirma o pedido durável, não o sucesso do processamento. O worker aplica a solicitação quando disponível, mantendo o mesmo ID de evento e reiniciando o contador de tentativas do job failed. Redis indisponível aparece nas métricas como available=false, com dados do banco ainda disponíveis; a consulta de broker tem limite aproximado de 1 segundo e recicla a conexão que não conseguiu iniciar.

## Ações humanas de ticket

Somente o analista atribuído com conversa em human usa `POST /conversations/:id/tickets/:ticketId/actions`. A operação é serializada contra release/close e delega apenas dono, analista, conversa e ticket persistidos. A credencial interna de 1 minuto só vale para POST da ação naquele ticket; não pode ler outras rotas ou atuar em outro ticket.

Body: `{requestId,expectedVersion,kind,note}`; kind é comment, transfer ou resolve. O legado bloqueia por dono/ticket, valida versão, grava auditoria e renova deadline atomicamente. Retries com a mesma chave/conteúdo retornam o resultado original; versão obsoleta, payload diferente ou ticket resolvido geram conflito. A nota é guardada no histórico de ações, sem apagar a descrição original. `GET /tickets/:id/actions` é consultável pelo dono autenticado. Uma simples mensagem humana no chat não altera o ticket.

Se houver timeout após o legado aceitar a ação, repetir o **mesmo requestId** para recuperar o resultado; não emitir UUID novo por erro de transporte.

## Simulação do legado

Em desenvolvimento/teste, `LEGACY_SIMULATION=off|unavailable|delay` e `LEGACY_DELAY_MS=0..30000`. unavailable responde 503 para requests autenticadas; delay espera o tempo informado antes de continuar. Em produção, o schema de ambiente rejeita qualquer modo diferente de off. As opções não alteram o `.env` automaticamente.

## Testes e parada

Integração usa volumes próprios `nexo-assist-tests_test_postgres_data` e `nexo-assist-tests_test_redis_data`, permitindo reinício real dos containers. Nunca compartilhe esses volumes com desenvolvimento. `pnpm infra:test:down` remove **apenas a stack descartável e seus volumes de teste**; o script usa compose.integration.yaml e down --volumes deliberadamente para essa stack.

As suites não devem rodar em paralelo na mesma stack. Integração limpa suas tabelas/filas antes de iniciar. Aceite para e religa somente Redis de teste. Reinício validado foi gracioso; interrupção abrupta de energia/disco e failover de produção não estão comprovados.

Banco e Redis contêm histórico sensível; não registrar tokens, bodies ou prompts completos. Retenção/anônimização de dados ainda não foi implementada. Credenciais e login demo continuam próprios para execução local.
