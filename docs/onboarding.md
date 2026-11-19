# Entrada no projeto

1. Leia `PRODUCT.md` e a matriz `prd-traceability.md` para entender o escopo real.
2. Prepare `.env` e rode os comandos do README.
3. Siga uma operação completa: `ChamadoController → PrepararRascunhoUseCase → ChamadoRepository → PostgresChamadoRepository`.
4. Compare com a conversa: controller → use case → transação mensagem/outbox → publicador → BullMQ → `ProcessarMensagemUseCase` → conclusão com lock.
5. Leia `business-rules.md` antes de alterar SLA, confirmação ou estados.
6. Execute `pnpm check` e `pnpm test:coverage`; confira as pendências em `quality.md`.

Novos domínios usam a mesma árvore do MoveMT. Crie camadas e DTOs quando tiverem responsabilidade concreta; não preencher diretórios com placeholders. Use nomes de negócio em português, arquivos kebab-case e uma classe por operação. Contratos compartilhados e nomes de integração podem permanecer em inglês.

Para continuar outra sessão, registre no próprio roadmap: objetivo, arquivos alterados, verificações reais, recursos ativos e próxima ação. Nunca registrar tokens, chaves ou conteúdo pessoal como memória.
