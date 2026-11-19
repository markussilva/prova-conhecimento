# Progresso do backend — 18/11/2026

> Registro desta etapa. As operações seguintes foram implementadas em 19/11/2026; veja [estado atual](backend-operations-2026-11-19.md).

## Entrega desta rodada

As três falhas anteriores foram corrigidas e a próxima parte do plano foi implementada: jornada de rascunho confirmado dentro da conversa e APIs do atendimento humano. A conformidade integral com o desafio continua dependendo das tarefas remanescentes do roadmap e da avaliação com um modelo real.

### Correções

- F-01: resumo do handoff automático usa as últimas mensagens do funcionário e a ação/motivo, separado do aviso exibido no chat.
- F-02: guard preserva o prazo do JWT e SSE encerra a assinatura na expiração; tokens sem expiração são rejeitados.
- F-03: publicador lê a outbox e chama Redis sem transação/lock de banco durante a espera; IDs estáveis e consumidor idempotente preservam retentativas. A leitura concorrente pode publicar o mesmo UUID; o consumidor revalida cancelamento/estado.
- Seed: monitor é REQ/Hardware/baixa; SAP é Acesso; e-mail é E-mail. O seed preserva registros existentes; o teste foi executado em banco descartável, sem atualizar silenciosamente dados locais anteriores.

### Novos fluxos

- Contexto persistido com fatos parciais, seleção e rascunho ativo.
- Perguntas determinísticas para campos faltantes, incluindo impacto/urgência, sem assumir booleanos ausentes.
- Chaves/títulos/categorias normalizados entre candidatos do próprio dono; seleção explícita em vez de merge sem confirmação.
- Preparação via HTTP do legado, blocos tipados de draft e confirmação/cancelamento explícitos ligados à conversa e requestId.
- Confirmação executada sem consultar LLM, com controle de estado/versão e endpoint remoto idempotente. Expirado/stale pede revisão de novo draft.
- Complemento preservando descrição anterior e chave; janela de reabertura continua controlada pelo serviço de chamados.
- Impacto crítico transfere com dados ainda incompletos, antes de depender da API do legado.
- Mensagens humanas com autoria e idempotência em waiting/human; somente analista atribuído responde, sem outbox/inferência.
- Filtros state/analystId e painel de tickets limitado ao analista atribuído durante human, usando proprietário persistido e HTTP delegado.

## Contratos e migrations

Novos endpoints Assist:

- `POST /api/v1/conversations/:id/commands` — select_ticket, confirm_draft, cancel_draft.
- `POST /api/v1/conversations/:id/human-messages` — mensagens para atendimento humano.
- `GET /api/v1/conversations/:id/tickets` — painel autorizado do analista atribuído.
- `GET /api/v1/conversations?state=human&analystId=<UUID>` — filtros.

Histórico/SSE possuem blocos `response` para question, ticket_list, draft, ticket e articles. O contexto de retomada está em `conversation.context`. Contratos detalhados em [API](../api.md).

Duas migrations novas no Assist, aplicadas nos bancos locais nesta sessão e nos testes: `1795000000000-conversation-workflow` e `1795000001000-human-messages`. Não há dependências novas nem necessidade de apagar volumes. O down de mensagens humanas recusa execução se apagaria suporte a mensagens analyst existentes.

Confirmação remota fica sob lock da conversa e timeout HTTP de 5s, serializando uma operação já autorizada com o handoff. Não há transação distribuída: se ocorrer falha local depois de confirmação remota, o retry usa o mesmo draft para recuperar o resultado. Reconciliação operacional de falhas sustentadas continua B-16.

## Verificações executadas

| Comando                     | Resultado                                                                                  | Evidência                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `pnpm check`                | Aprovado: ESLint, tipos de produção/testes, 73 testes em 7 suítes e build dos 5 workspaces | [Saída](evidence/2026-11-18-check.txt)                                        |
| `pnpm test:coverage`        | Aprovado: 100% de linhas/statements/funções e 94,79% de branches no núcleo selecionado     | [Saída](evidence/2026-11-18-coverage.txt)                                     |
| `pnpm test:integration`     | 17 testes aprovados com PostgreSQL/Redis reais, incluindo jornada e atendimento humano     | [Saída](evidence/2026-11-18-integration.txt)                                  |
| `pnpm test:acceptance`      | 3 testes aprovados: resumo, expiração SSE e Redis parado sem bloquear handoff              | [Saída](evidence/2026-11-18-acceptance.txt)                                   |
| `pnpm format:check`         | Aprovado                                                                                   | [Saída](evidence/2026-11-18-format.txt)                                       |
| `pnpm migration:run`        | Executado nos bancos locais, sem erro                                                      | Comando de migrations explícito; nenhuma execução automática em build/request |
| HTTP `/docs-json` do Assist | 200 após migrations                                                                        | Verificação local, sem acionar LLM                                            |

São 93 testes únicos aprovados: 73 unitários, 17 integração e 3 aceite. Integração e aceite foram executados sequencialmente na stack `nexo-assist-tests` (55432/56379), separada da infraestrutura de desenvolvimento. O aceite interrompe temporariamente apenas o Redis de teste. A infraestrutura de desenvolvimento foi preservada.

O recorte de cobertura foi ampliado com a política de workflow e `ConduzirChamadoUseCase`, mantendo os limiares. Não inclui repositórios SQL, transporte, filas, controllers e toda a autenticação; as asserções dessas partes são exercitadas na integração, sem alegar cobertura global de 100%.

## Evidência dos cenários novos

A integração comprova coleta em duas mensagens, draft sem mutação antecipada, rejeição de confirmação em outra conversa/dono, retry do comando sem duplicidade, confirmação sem LLM, complemento preservando descrição, cancelamento, conflito por expiração, handoff crítico, mensagens humanas sem jobs, autorização do analista atribuído, filtros e classificações dos dados de exemplo. Permanecem aprovados os casos anteriores de concorrência, limite persistido de 30, reinício da API, resposta tardia e 503 com três tentativas.

Os testes de aceite preservam as expectativas de segurança e negócio. No cenário Redis, a instrumentação observa a tentativa de publicação, sem exigir o antigo lock defeituoso como pré-condição.

## Limitações e próximas tarefas

- B-05: matching semântico e qualidade de extração/recuperação com modelo real. A normalização atual é determinística e não cobre toda paráfrase.
- B-14: transferência e atualização humana do ticket no legado, com renovação de SLA; mensagem de chat não altera automaticamente o ticket.
- B-15: simulação configurável de timeout/503 no próprio legado; os testes usam um servidor local de falhas.
- B-16/B-17: reconciliação após perda do Redis, ferramentas operacionais, métricas e paginação/testes adicionais de falhas simultâneas.
- Provedor/modelo e orçamento ainda não definidos; nenhuma chamada paga foi executada. Prompt alterado para triage-v2; dataset revisado com 11 cenários, mas avaliação real permanece não executada.
- Frontend, deploy e publicação permanecem fora desta rodada.

Não houve commit, CI, Sonar ou revisão independente por outro agente nesta rodada. O relatório de outubro é histórico; este documento registra o estado atual e deve ser lido junto ao [roadmap](../roadmap.md).
