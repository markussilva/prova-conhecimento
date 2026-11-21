# chamados

Siga o `AGENTS.md` da raiz do backend (`nexo-assist-api`). Este serviço é dono apenas do banco `chamados`. Não acessar o banco do outro serviço; usar contrato HTTP autenticado. Migrations são explícitas e pertencem a `src/infrastructure/database/migrations`.

Controllers validam/delegam; use cases ficam em `application/usecases`; SQL fica em repositórios em `infrastructure/repositories`. Preserve contratos, ownership, concorrência e recuperação. Consulte `docs/api.md`, `docs/business-rules.md` e `docs/quality.md` na raiz do backend.
