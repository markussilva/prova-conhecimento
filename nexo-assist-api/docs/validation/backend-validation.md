# Validação do backend — 26/10/2026

> Registro histórico. F-01/F-02/F-03 foram corrigidos em 18/11/2026; consulte o [estado atualizado](backend-progress-2026-11-18.md). Os resultados abaixo preservam a evidência original.

## Resultado

**Não aprovado como backend completo do desafio.** A rodada executou 41 testes unitários, 12 de integração real e 3 de aceite de regressões: **53 passaram e 3 falharam**. Os três erros de aceite foram reproduzidos, permanecem abertos e não foram mascarados com skip ou alteração de expectativas.

Lint, tipos, build e formatação passaram. A cobertura de linhas é 100% **somente nas três políticas e no orquestrador selecionados**, com 94,93% de branches nesse conjunto. O arquivo `ProcessarMensagemUseCase` isoladamente tem 88,88% de branches. Repositórios, autenticação, filas, transports e migrations não integram esse recorte de cobertura.

Foram usados PostgreSQL e Redis reais na stack `nexo-assist-tests`, bancos `assist_test`/`chamados_test`, portas 55432/56379, APIs em portas efêmeras, dados fictícios e `LLM_MODE=disabled`. A simulação de 503 usou um servidor HTTP local real; a interpretação foi controlada por mock. Nenhuma chamada paga de modelo foi executada.

## Comandos e evidências

| Verificação                                                                                                                                        | Resultado                                                             | Evidência                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm check`                                                                                                                                       | Aprovado: lint, tipos, 41 testes em 5 suítes e build dos 5 workspaces | [Saída](evidence/check.txt)                                                        |
| `pnpm test:coverage`                                                                                                                               | Aprovado: linhas/statements/funções 100%; branches 94,93% no núcleo   | [Saída](evidence/coverage.txt)                                                     |
| `pnpm format:check`                                                                                                                                | Aprovado                                                              | [Saída](evidence/format.txt)                                                       |
| `pnpm infra:test:up`                                                                                                                               | PostgreSQL e Redis iniciados e saudáveis                              | Stack isolada definida em `compose.integration.yaml`                               |
| `pnpm test:integration`                                                                                                                            | 12 testes aprovados em uma suíte                                      | [Saída](evidence/integration.txt)                                                  |
| `pnpm test:acceptance`                                                                                                                             | **3 falhas confirmadas em 3 testes**                                  | [Saída](evidence/acceptance.txt)                                                   |
| `AGENT_CONFIDENCE_THRESHOLD=0.99 pnpm test --runTestsByPath apps/assist/src/modules/agent/application/usecases/processar-mensagem.usecase.spec.ts` | Antes: 6 falhas; após isolamento do ambiente: 12 aprovados            | [Antes](evidence/environment-before.txt), [depois](evidence/environment-after.txt) |

`pnpm check` não inclui integração nem aceite; aprovação desse comando não aprova o backend completo. Os testes novos de aceite são executados separadamente por `pnpm test:acceptance` e atualmente devem retornar exit code 1 até os problemas de produção serem corrigidos.

## Integrações comprovadas

Fonte executada: [backend.integration.ts](../../apps/assist/test/backend.integration.ts).

| Cenário                                      | Resultado / evidência comportamental                                                                |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Acesso sem token / payload incompleto        | 401 / 400                                                                                           |
| Rascunho antes de confirmação                | Nenhum ticket criado antes de confirmar                                                             |
| Outro funcionário confirma ou consulta       | Draft inacessível com 404; ticket não aparece na lista alheia                                       |
| Confirmação concorrente do mesmo draft       | Mesmo ID e uma criação; statuses de sucesso e ID válido verificados                                 |
| Dois drafts concorrentes para o problema     | Segundo fica stale e recebe 409; atualização posterior incrementa versão                            |
| Reabertura                                   | 4 dias reutiliza ticket; 8 dias cria outro; limite exato de 7 dias coberto pela política unitária   |
| Histórico e idempotência de mensagem         | Outro funcionário recebe 404; retry retorna mesmo ID; conteúdo diferente com mesma chave recebe 409 |
| Mensagem → outbox → Redis → worker → handoff | Uma resposta persistida, estado waiting, pausa, claim e release                                     |
| Entrega duplicada                            | Não gera segunda resposta nem muda estado após resultado persistido                                 |
| Draft expirado                               | 409 DRAFT_EXPIRED sem confirmação/mutação                                                           |
| Contagem persistida                          | 30 envios aceitos com outbox correspondente; 31º recebe MESSAGE_LIMIT                               |
| Concorrência de analistas                    | Um claim vence; outro recebe 403 e não devolve atendimento alheio                                   |
| Conclusão tardia                             | Após handoff, resposta antiga é descartada; job cancelado não volta ao liberar agent                |
| Reinício da API                              | Nova instância Assist recupera estado waiting e histórico com token ainda válido                    |
| Falha HTTP 503 do legado                     | 3 requisições reais, 3 tentativas BullMQ, job failed retido e fallback persistido para humano       |

A tabela contém várias asserções agrupadas nos 12 testes. Reinício da API não equivale a reinício dos containers nem a recuperação após perda total do Redis.

## Falhas confirmadas

### F-01 — Handoff automático sem contexto do problema [P2]

- Requisito: RN-07 / Anexo A, transferência com resumo do caso.
- Local: `apps/assist/src/modules/conversa/infrastructure/repositories/postgres-conversa.repository.ts`, linhas 187–190.
- Reprodução automatizada: primeiro cenário em [backend.acceptance.ts](../../apps/assist/test/backend.acceptance.ts).
- Entrada: mensagem sobre VPN sem conexão no Windows 11; conclusão automática com handoff.
- Esperado: resumo identifica problema/contexto para o analista.
- Observado: `summary` contém apenas “Sua conversa foi encaminhada para um analista.”; a asserção por “VPN” falha. O histórico existe, mas o resumo não atende ao requisito.
- Correção indicada: montar resumo a partir do contexto persistido e ações relevantes; manter o aviso exibido ao funcionário separado do resumo de atendimento.

### F-02 — SSE continua recebendo dados após expiração do JWT [P2]

- Local: `apps/assist/src/modules/conversa/infrastructure/controllers/conversa.controller.ts`, método `events`; `packages/auth/src/index.ts`, guard que valida token somente na abertura.
- Reprodução automatizada: segundo cenário de aceite.
- Entrada: token com validade de 2 segundos, abertura SSE, espera até expirar, alteração da conversa por outra sessão válida.
- Esperado no teste de segurança: stream encerrado ao fim da validade da credencial.
- Observado: conexão original recebe snapshot novo com estado waiting depois da expiração.
- Impacto: acesso continua além da validade da sessão; **não foi observado vazamento entre proprietários**.
- Correção indicada: preservar prazo da credencial e encerrar/revalidar streams; testar reconexão e expiração.

### F-03 — Redis indisponível bloqueia transferência manual [P2]

- Locais: `apps/assist/src/infrastructure/queues/outbox.publisher.ts`, linhas 33–45; atualização da outbox em `postgres-conversa.repository.ts`, método `transition`.
- Reprodução automatizada: terceiro cenário de aceite, parando e religando **apenas o Redis da stack de teste**.
- Procedimento: conexão BullMQ estabelecida; parar Redis; iniciar publicação; confirmar no PostgreSQL transação ociosa mantendo lock de outbox; pedir handoff com timeout de 1 segundo.
- Esperado: transferência persistível sem depender da disponibilidade do broker.
- Observado: `TimeoutError` no handoff. Publicador mantém o lock durante espera de `queue.add`; a transferência aguarda o mesmo registro. Após religar Redis, a publicação pode terminar e liberar o lock.
- Limite: o teste comprova bloqueio superior a 1 segundo sob a condição reproduzida; não mede duração máxima nem garante ausência de deadlocks em todos os cenários.
- Correção indicada: limitar/retirar espera de Redis da transação com locks longos; preservar entrega ao menos uma vez, cancelamento e idempotência. Um simples timeout sem controlar a operação pendente não basta para comprovar recuperação.

## Outros achados e correções da rodada

- **Seed incorreto [P2, inspeção estática]:** `apps/chamados/src/infrastructure/database/seed.ts`, linhas 93–109, força INC/Hardware/média em todos os exemplos. “Monitor adicional” deveria representar requisição; SAP e e-mail têm categorias próprias. Não foi executado um teste de seed nesta rodada; achado sustentado pelo código, sem afirmar avaliação real de classificação do LLM.
- **Dependência de ambiente dos testes, corrigida:** com limiar externo 0,99, seis cenários unitários falhavam. O teste agora controla e restaura as variáveis de ambiente, preservando a configuração real de produção. A repetição com limiar externo passou em todos os 12 cenários.
- **Isolamento da integração, corrigido:** antes da suíte, limpar apenas tabelas dos bancos dedicados `_test` e a fila na porta fixa 56379. A suíte aguarda publicação em lotes até seu job existir; não confunde uma obrigação ainda não publicada com falha do retry. Não executar suites de integração/aceite simultaneamente na mesma stack.
- Nenhum limiar foi reduzido, nenhuma exclusão de cobertura ampliada, nenhum teste de aceite foi ignorado e nenhum código de produção foi alterado nesta rodada.

## Matriz de regras e limites da evidência

| Regras                         | Situação                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| RN-01/02 — tipos e categorias  | Contratos presentes; semântica do LLM não avaliada; seed possui classificação incorreta                                |
| RN-03/04 — prioridade e SLA    | Políticas unitárias aprovadas; calendário sem feriados é premissa; atualização humana ainda pendente                   |
| RN-05 — confirmação            | Prepare/confirm, isolamento, stale, concorrência e expiração aprovados por API; confirmação conversacional pendente    |
| RN-06 — duplicidade/reabertura | Chave explícita e janela temporal aprovadas; matching semântico pendente                                               |
| RN-07 — transferência          | Lifecycle e fallback 503 aprovados; resumo automático falha e Redis indisponível bloqueia handoff                      |
| RN-08 — privacidade            | JWT e isolamento entre funcionários aprovados nos cenários executados; expiração SSE falha                             |
| RN-09 — somente TI             | Orquestração com intenção mockada aprovada; comportamento real do modelo não avaliado                                  |
| RN-10 — agent pausado          | Transições, disputa de claim, conclusão tardia e cancelamento aprovados                                                |
| RN-11 — limite                 | Política e persistência de 30 mensagens aprovadas                                                                      |
| RN-12 — falhas                 | 503/retry/esgotamento aprovados; bloqueio com Redis fora confirmado; falha simultânea de banco no fallback não testada |
| RN-13 — persistência           | Reinício da API aprovado; reinício total de containers, Redis AOF e perda total do broker não validados                |
| RN-14 — transparência          | Traces persistidos nos cenários; qualidade de justificativa/decisão do modelo ainda não avaliada                       |

## Avaliação de IA e funcionalidades pendentes

`evals/triage.json` contém nove cenários de aceite e declara `acceptance-scenarios-not-executed`. Não há runner de avaliação real implementado; não houve chamada de provedor, medição de custo/latência nem avaliação factual de Windows 10/11 ou prompt injection com LLM. A ausência dessa avaliação não foi convertida em aprovação.

Continuam pendentes: coleta de campos no chat, confirmação vinculada à conversa, seleção/cards, matching semântico, encaminhamento crítico completo, mensagens humanas, painel autorizado dos tickets do funcionário atendido, filtros, transferência de ticket no legado e recuperação após perda total do Redis. Ver `../roadmap.md` e `../prd-traceability.md`.

## Revisão e encerramento

Dois agentes revisaram em leitura: regras/cobertura e segurança/filas. O coordenador executou os testes, reproduziu os achados e integrou as evidências. Isso não representa CI, Sonar ou revisão externa independente da equipe de agentes. Não houve commit, publicação ou deploy; o diretório não possui Git.

Para repetir: iniciar a stack com `pnpm infra:test:up`, executar unitários/integração e depois `pnpm test:acceptance`; esta última suíte interrompe temporariamente o Redis de teste e deve rodar sem outras suites usando a stack. Encerrar com `pnpm infra:test:down`. As tabelas de teste são limpas pela suíte de integração; use somente bancos dedicados e descartáveis.

**Próximo passo recomendado:** corrigir F-01/F-02/F-03 e o seed, executar novamente o aceite e concluir as lacunas funcionais do backend antes de considerar aprovada a jornada completa para a interface.
