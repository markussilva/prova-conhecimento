# Nexo Assist — organização do repositório

O repositório Git é único na raiz. Há dois projetos independentes, cada um com instalação e lockfile próprios:

- `nexo-assist-api/`: backend NestJS e worker. Leia `nexo-assist-api/AGENTS.md` e os documentos relevantes antes de alterar esse projeto.
- `nexo-assist/`: frontend React/TypeScript/Vite. Leia `nexo-assist/AGENTS.md` e `nexo-assist/docs/architecture.md` antes de alterar esse projeto.

Produto, regras e contratos canônicos: `nexo-assist-api/PRODUCT.md`, `nexo-assist-api/docs/business-rules.md` e `nexo-assist-api/docs/api.md`. Pendências do backend: `nexo-assist-api/docs/roadmap.md`; implementação das telas: `nexo-assist/docs/roadmap.md`.

Backend usa pnpm; frontend usa Yarn 1.22.22. Execute na pasta de cada projeto ou use `pnpm --dir nexo-assist-api <comando>` / `yarn --cwd nexo-assist <comando>`. Não há workspace pnpm na raiz. Preserve identidade Docker, volumes e .env local; não apague dados para corrigir caminhos. Frontend consome HTTP/SSE e não importa aplicações/pacotes internos do backend.

Mantenha o menor escopo, preserve alterações existentes e valide mudanças relevantes. Diferencie estrutura criada, testes locais e integração comprovada. Não crie commits, push, deploy ou mensagens externas sem solicitação para essa entrega. Perfis de desenvolvimento do backend ficam em `nexo-assist-api/.agents/roles`; eles não iniciam agentes automaticamente. Delegação depende de autorização da sessão e das ferramentas disponíveis.

Hook `pre-push` compartilhado em `.githooks/`, solicitado pelo usuário. Ative por clone com `sh scripts/install-git-hooks.sh`. O gate canônico `sh scripts/check-before-push.sh` executa check e formatação dos dois projetos com seus gerenciadores próprios; não instala dependências nem inicia Docker, migrations ou avaliações pagas. Testes do hook: `node --test scripts/git-hooks.test.mjs`. Não substituir hooks já configurados silenciosamente.
