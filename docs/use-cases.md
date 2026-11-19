# Casos de uso e aceite

Status funcional detalhado em `prd-traceability.md`. Cada operação implementada possui classe `*UseCase`; operações futuras têm contrato de aceite abaixo, sem classes vazias fingindo implementação.

| ID    | Caso / ator                                | Entrada e resultado                                                  | Aceite e falhas                                                                                                             |
| ----- | ------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| UC-01 | Login demo / funcionário                   | E-mail fixture + senha não vazia → JWT                               | E-mail inexistente 401; papel não vem do body; produção 403                                                                 |
| UC-02 | Criar conversa / funcionário               | Identidade autenticada → conversa agent                              | Proprietário vem do JWT; estado e histórico sobrevivem ao restart                                                           |
| UC-03 | Retomar histórico / dono ou analista       | ID → conversa + mensagens e decisões                                 | Outro funcionário recebe 404; analista autenticado consulta console                                                         |
| UC-04 | Enviar mensagem / dono                     | UUID de request + texto → mensagem aceita 202                        | Transação com outbox; 30 mensagens; uma pendente; repetição idempotente                                                     |
| UC-05 | Processar mensagem / worker                | ID persistido → interpretação + ação auditada                        | Revalida estado/versão; tools leem apenas dados do dono; erro propaga para retry                                            |
| UC-06 | Buscar conhecimento / funcionário          | Consulta → até 5 artigos                                             | Conteúdo com fontes; artigo de VPN conserva restrição Windows 10; sem evidência transfere                                   |
| UC-07 | Consultar chamados / funcionário           | Identidade → últimos 50 tickets                                      | Sem vazamento entre donos; consulta vencida transfere conversa                                                              |
| UC-08 | Preparar rascunho / funcionário            | Título, descrição, tipo, categoria, afetados, impacto, chave → draft | Nenhum ticket alterado; prioridade calculada; alvo e operação explícitos                                                    |
| UC-09 | Confirmar rascunho / funcionário           | ID do draft → criar/atualizar/reabrir                                | Dono obrigatório; vence em 30min; versão stale 409; retry retorna mesmo resultado                                           |
| UC-10 | Solicitar transferência / dono             | Conversa e resumo opcional → waiting                                 | Resumo salvo; outboxes anteriores cancelados; agent para                                                                    |
| UC-11 | Assumir atendimento / analista             | Conversa waiting → human                                             | Um analista vence a disputa; atribuição persistida                                                                          |
| UC-12 | Devolver ao agent / analista atribuído     | Conversa human → agent                                               | Outro analista 403; job antigo cancelado não volta                                                                          |
| UC-13 | Encerrar / analista                        | Conversa waiting/human → closed                                      | Encerrada não recebe mensagens automáticas                                                                                  |
| UC-14 | Listar conversas / funcionário ou analista | Identidade → até 50 recentes                                         | Funcionário só próprias; analista console global; filtros state/analystId implementados                                     |
| UC-15 | Acompanhar conversa / dono ou analista     | SSE autenticado → snapshots alterados                                | Lê estado persistido; reconecta sem depender de tokens do LLM                                                               |
| UC-16 | Construir draft conversacional / agent     | Histórico + perguntas + seleção → UC-08                              | Implementado com contexto persistido, perguntas e comando confirm_draft                                                     |
| UC-17 | Complementar chamado / funcionário         | Seleção + complemento → draft update                                 | Seleção explícita e merge preservam descrição e chave do ticket                                                             |
| UC-18 | Responder como humano / analista atribuído | Mensagem → histórico e atualização                                   | Mensagens humanas autorizadas e persistidas; agent pausado; alteração explícita no ticket tem endpoint próprio e renova SLA |
| UC-19 | Painel do funcionário / analista atribuído | Atendimento autorizado → tickets do dono                             | Implementado com autorização pela atribuição e HTTP delegado ao proprietário                                                |

## Fluxos principais

Abertura: funcionário relata → consultar duplicados → buscar conhecimento quando adequado → perguntar campos faltantes → calcular prioridade e SLA → persistir e exibir draft → confirmar o ID → UC-09 → exibir ticket. UC-08/09 estão ligados ao chat e à confirmação explícita do draft ativo. Os testes usam interpretação controlada, sem afirmar avaliação linguística do LLM.

Consulta: interpretar intenção → consultar Chamados por HTTP delegado → exibir status/prazo/fontes → transferir se vencido. Estado de seleção e blocos de cards estão persistidos; a interface visual continua pendente.

Falha: mensagem já está persistida → outbox tenta publicar → worker tenta até três vezes → job falho permanece retido → tenta transferir ao humano. Se o banco também falhar durante o handoff, é necessária recuperação operacional explícita; não informar ao usuário uma transferência que não foi persistida.

## Operações adicionais

- UC-20: analista atribuído comenta, transfere ou resolve ticket do funcionário atendido, com expectedVersion e requestId, sem trocar dono nem apagar descrição. Repetição retorna resultado original; conflito 409 e ticket alheio 404.
- UC-21: operador analyst consulta métricas/failed sem conteúdo de usuário; com Redis fora, recebe estado degradado e contagens do banco.
- UC-22: operador solicita retry durável somente de mensagem elegível sem resposta; mantém UUID, verifica state/cancelamento e rejeita reativação de atendimento humano.
- UC-23: usuário percorre conversas, mensagens e tickets por cursor mantendo escopo; o worker retoma pelo contexto recente após histórico longo.
