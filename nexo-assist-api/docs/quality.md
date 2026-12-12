# Qualidade e evidências

## Escopo das verificações

Os comandos canônicos são `pnpm check`, `pnpm test:coverage` e `pnpm format:check`. O Jest unitário mede políticas de prioridade/SLA/estado/workflow e os use cases `ProcessarMensagemUseCase`/`ConduzirChamadoUseCase`. Limiares: 95% de linhas, funções e statements; 90% de branches nesse conjunto. Repositórios SQL, transportes, migrations e filas não estão incluídos nessa porcentagem. Não interpretar como cobertura global do backend.

`pnpm lint` e `pnpm lint:check` verificam sem alterar arquivos; `pnpm lint:fix` aplica correções automáticas. `pnpm test` executa Jest em série, `pnpm test:watch` acompanha alterações e `pnpm test:coverage` coleta cobertura V8. A configuração de integração reutiliza o transform e os aliases, mas seleciona somente `*.integration.ts`.

Casos: impacto/urgência; janela útil e fim de semana; crítica corrida; resolução até 7 dias; limite de 30; transições; baixa confiança; privacidade do contexto delegado; fontes reais; vazio; fora de TI; intenção de escrita sem mutação implícita; erro transitório propagado.

## Integração real preparada

```sh
pnpm infra:test:up
pnpm test:integration
pnpm infra:test:down
```

A stack usa portas 55432/56379, bancos terminados em `_test` e volumes nomeados exclusivos de PostgreSQL/Redis. Não usa o volume de desenvolvimento. A suíte aplica migrations, inicia as APIs em portas efêmeras e o worker em modo disabled; valida JWT, isolamento entre funcionários, confirmação concorrente/idempotente, draft obsoleto, atualização, janela de reabertura e mensagem→outbox→BullMQ→handoff.

A suíte falha se o banco não termina em `_test`. Para endereços alternativos, usar `TEST_ASSIST_DATABASE_URL` e `TEST_CHAMADOS_DATABASE_URL`, sempre de teste. Não apontar para bancos de desenvolvimento/produção. Testes de integração podem deixar dados fictícios no ambiente de teste até a stack ser removida.

## Roteiro complementar

- Reiniciar todos os processos e confirmar persistência do histórico/estado/tickets.
- Parar Redis depois do 202, observar outbox pendente, religar e confirmar uma resposta.
- Transferir manualmente durante inferência lenta e confirmar ausência de resposta tardia; devolver e aceitar nova mensagem.
- Disputar claim entre dois analistas e validar um único responsável.
- Simular 503/timeout do legado e observar retry limitado, failed retido e handoff final.
- Conferir SSE, desconexão e reconexão, sem vazamento por troca de usuário.
- Conferir schemas Swagger e exemplos com chamadas reais.

## Estado da validação desta entrega

Rodada atual de 19/11/2026: [operações e recuperação](validation/backend-operations-2026-11-19.md). Foram aprovados 86 testes unitários, 23 de integração real e 3 de aceite (112 únicos), além de lint, tipos, build e formatação.

A cobertura selecionada possui 100% de linhas/statements/funções e 93,40% de branches; o recorte foi ampliado com os use cases de operação. Continua sem representar todo o backend. A integração inclui ações humanas/auditoria/SLA, reconciliação de job perdido, retry após falha de persistência simulada, paginação e restart gracioso real de PostgreSQL/Redis. O aceite inclui broker fora e shutdown/recuperação da inspeção de métricas.

Preflight de IA foi executado sem requests pagos; o modo live está bloqueado por chave ausente. Veja o [guia de IA](llm-onboarding.md). Classificação isolada não comprova invariantes do fluxo completo, e matching semântico ainda depende de avaliação específica.

`pnpm check` não inclui integração/aceite. Suites devem rodar sequencialmente na stack descartável, que agora usa volumes nomeados próprios para permitir restart. A integração limpa suas tabelas/filas; `infra:test:down` remove apenas os volumes de teste. A infraestrutura de desenvolvimento foi preservada.

Nenhum limiar foi reduzido ou teste ignorado; não foi usado forceExit. Não houve CI, Sonar, commit ou revisão independente nesta rodada. Registros de outubro e da rodada anterior de novembro permanecem como histórico.

## Reorganização em 21/11/2026

Backend movido para `nexo-assist-api` e fundação React criada em `../nexo-assist`, sem mudança de regras/contratos/migrations. A rodada após a mudança está em [reorganização](validation/restructure-2026-11-21.md), com check, integração/aceite e limites da estrutura frontend. Os comandos deste documento devem ser executados na raiz do backend.

## Conta demo Markus — 21/11/2026

Adicionada a identidade employee `markus@nexo.example`, com UUID próprio e estável, à lista de fixtures de autenticação. Sem migration, seed ou alteração de papéis/permissões. Login local real retornou HTTP 201 e consulta de conversas com o token emitido retornou HTTP 200; token não foi registrado. `pnpm check` passou com 86 testes unitários, lint, tipos e build. A conta usa o contrato de senha não vazia do login demo, sem cadastro persistido de senha. Esta rodada não repetiu integração completa ou avaliação de IA.

## Perfil próprio — 21/11/2026

Novo GET /api/v1/auth/me com JwtAuthGuard e ConsultarPerfilUseCase. Nomes adicionados às fixtures; login mantém claims mínimos. Sem migration ou persistência de senha. `pnpm check` passou com 91 testes unitários, lint, tipos e build. Cinco testes novos validam perfil próprio, analista e rejeição de subject/papel/e-mail inconsistentes.

Integração real passou com 24 testes, incluindo ausência de JWT e tentativa de trocar usuário via query, que continua retornando apenas o dono autenticado. Login de Markus e apresentação dos dados também foram exercitados no navegador. Aceite de falhas, avaliação de IA e cobertura não foram repetidos nesta rodada. [Check](validation/evidence/2026-11-21-profile-check.txt), [integração](validation/evidence/2026-11-21-profile-integration.txt) e [formatação](validation/evidence/2026-11-21-profile-format.txt).

## Revalidação local — 22/11/2026

pnpm check aprovado: lint, tipos, 91 testes unitários e build. Integração real aprovada com 24 testes; aceite aprovado com 3 testes, sem LLM pago. A primeira tentativa de integração foi bloqueada pelo sandbox (EPERM); a execução autorizada usou a stack isolada de PostgreSQL/Redis.

O aceite inicialmente falhou porque o inspector usava o Redis padrão 6379 enquanto o cenário parava o Redis de teste 56379. Corrigida somente a configuração do teste para REDIS_HOST=127.0.0.1 e REDIS_PORT=56379; nova execução passou. O Jest ainda emitiu aviso de operações assíncronas após a suíte de aceite, mas o processo encerrou com código 0, sem forceExit. A causa desse aviso permanece pendente.

[Evidência de integração](validation/evidence/2026-11-22-integration.txt) e [aceite após correção](validation/evidence/2026-11-22-acceptance.txt). Não houve teste de navegador, auditoria de acessibilidade ou avaliação com modelo real nesta rodada. Containers isolados de teste mantidos; volumes de desenvolvimento preservados.
