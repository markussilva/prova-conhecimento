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
