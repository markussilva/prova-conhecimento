# Reorganização do repositório — 21/11/2026

## Mudança

Backend completo movido para `nexo-assist-api/`: apps, packages, workspace/lockfile pnpm, configuração, migrations, Compose, seed, testes, documentação, perfis e arquivos locais ignorados. Os arquivos versionados originais foram conferidos contra HEAD: nenhum ficou ausente no destino. Fontes de aplicação, migrations e contratos HTTP não foram alterados.

Frontend independente em `../nexo-assist/`, com bootstrap React/TypeScript/Vite vazio, camadas documentadas, aliases, ESLint, Prettier e Jest/jsdom. Há lockfile próprio; instalação de um projeto não instala o outro. O Git continua único na raiz; não houve commit ou push nesta entrega.

O Compose de desenvolvimento fixa `name: prova-conhecimento`, nome inferido anteriormente do diretório, para manter identidade de volumes/containers. A stack de teste continua `nexo-assist-tests`. `.env` local foi preservado no backend e permanece ignorado. Watchers/IDE que usam caminhos antigos precisam ser reabertos. Não foram apagados volumes de desenvolvimento.

## Verificações

- `pnpm install --frozen-lockfile` no backend: aprovado, sem alteração do lockfile.
- `pnpm check` no backend: lint, tipos, 86 testes unitários e build aprovados.
- `pnpm format:check` no backend: aprovado após ajustes de formatação; dois JSONs históricos tiveram somente normalização de whitespace.
- `pnpm test:integration`: 23 testes aprovados na stack isolada, incluindo restart PostgreSQL/Redis.
- `pnpm test:acceptance`: 3 testes aprovados. A execução inicial emitiu aviso de shutdown assíncrono; a repetição com `--detectOpenHandles` também passou e encerrou sem listar handles pendentes. Saída inicial preservada em `evidence/2026-11-21-restructure-acceptance-initial.txt`.
- Frontend: instalação com lockfile, lint, tipos, build e formatação aprovados. Jest executou sem specs e com `--passWithNoTests`; isso não representa testes de funcionalidade.
- Links dos índices e cookbook conferidos; arquivos locais, builds e dependências permanecem ignorados.

Evidências: [backend check](evidence/2026-11-21-restructure-backend-check.txt), [integração](evidence/2026-11-21-restructure-integration.txt), [aceite com diagnóstico](evidence/2026-11-21-restructure-acceptance.txt) e [frontend](../../../nexo-assist/docs/validation/evidence/2026-11-21-check.txt).

## Limites

Sem telas, roteador funcional, cliente HTTP/SSE, autenticação de navegador ou jornada integrada. Nenhuma avaliação paga de IA foi executada. Servidores de desenvolvimento não foram reiniciados como prova de funcionamento. `vite build` valida o bootstrap, não a fidelidade ao protótipo. As pendências funcionais do desafio permanecem no roadmap; esta mudança é organizacional.
