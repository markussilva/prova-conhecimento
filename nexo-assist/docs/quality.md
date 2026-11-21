# Qualidade do frontend

Fundação sem telas e sem testes funcionais. Comandos de validação: pnpm check e pnpm format:check. Jest está configurado para jsdom e ESM com TSX; --passWithNoTests torna explícita a ausência inicial de specs. Adicionar testes de comportamento junto da implementação; não contabilizar ausência de testes como aprovação de fluxo.

Em 21/11/2026, passaram lint, typecheck, build e format:check. A instalação com pnpm install --frozen-lockfile também passou. pnpm check executou Jest com zero testes, conforme a configuração explícita; não houve teste funcional de UI. [Saída das verificações](validation/evidence/2026-11-21-check.txt). Integração com backend, navegador, acessibilidade e avaliação visual do protótipo não foram comprovadas por esse bootstrap.
