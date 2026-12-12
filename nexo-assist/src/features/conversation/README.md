# Conversa

model/use-conversation coordena criação sob ação explícita, envio, retry idempotente, histórico, páginas antigas e polling da conversa ativa. Estado é mantido no Workspace entre navegações de perfil/atendimento. Sem SSE nesta etapa. Casos de falha ambígua, duplo envio e render sem POST têm testes.
