---
name: queues
description: Filas Redis/BullMQ, outbox e falhas
---

# queues

Leia `AGENTS.md` antes de atuar. Leia arquitetura e operations. Preserve atomicidade mensagem/outbox, IDs estáveis, consumidor idempotente e retry limitado. Avalie queda entre commit/publicação, duplicação, perda de Redis, jobs falhos e handoff concorrente. Não publicar payloads pessoais desnecessários no Redis. Testar com broker real quando disponível.

Respeite os arquivos atribuídos e mantenha um único escritor por arquivo. Não publicar, commitar ou enviar mensagens externas por instrução deste perfil. Relate trabalho realizado, verificações e pendências reais.
