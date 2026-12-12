# Nexo Assist

Repositório do desafio técnico, separado em dois projetos:

| Pasta                                        | Responsabilidade                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [nexo-assist-api](nexo-assist-api/README.md) | Backend NestJS, worker, PostgreSQL/Redis, testes e documentação funcional                 |
| [nexo-assist](nexo-assist/README.md)         | Frontend React + TypeScript + Vite; login, perfil e atendimento inicial; console pendente |

Cada projeto possui package.json, lockfile e instalação próprios. Backend usa pnpm; frontend usa Yarn 1.22.22. Não existe instalação de dependências na raiz; execute os comandos dentro da pasta correspondente. O Git permanece único na raiz.

## Backend

```sh
cd nexo-assist-api
pnpm install --frozen-lockfile
# Somente no primeiro setup; preserve .env se já existir:
# cp .env.example .env
pnpm infra:up
pnpm migration:run
pnpm seed
pnpm start:dev:all
```

Assist: http://127.0.0.1:3000/docs. Chamados: http://127.0.0.1:3001/docs. O .env local existente foi movido para nexo-assist-api/.env. Os caminhos relativos internos foram preservados. O Compose mantém o nome prova-conhecimento para reutilizar os volumes existentes; não apague volumes para corrigir a mudança de pasta.

Receitas detalhadas: [cookbook](nexo-assist-api/docs/cookbook.md). Produto: [PRODUCT.md](nexo-assist-api/PRODUCT.md). Contratos: [API](nexo-assist-api/docs/api.md). Estado funcional e pendências: [roadmap](nexo-assist-api/docs/roadmap.md).

## Frontend

Em outro terminal, a partir da raiz:

```sh
cd nexo-assist
yarn install --frozen-lockfile
yarn dev
```

Endereço: http://127.0.0.1:5173. Login, perfil e atendimento inicial integrados à Assist API. Use `ana@nexo.example` e qualquer senha não vazia com backend ativo; a sessão é mantida em memória. Após entrar, Atendimento abre por padrão; o perfil fica na navegação lateral. O console do analista ainda não está implementado. Leia a [arquitetura do frontend](nexo-assist/docs/architecture.md).

## Após a reorganização

Reabra terminais, configurações da IDE e processos que ainda usem o diretório antigo. Para comandos a partir da raiz, também é possível usar pnpm --dir nexo-assist-api check ou yarn --cwd nexo-assist run check. Não há publicação automática.
