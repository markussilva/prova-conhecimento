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

## Verificações antes do push

Após instalar as dependências dos dois projetos, execute uma vez por clone, na raiz:

```sh
nvm use
sh scripts/install-git-hooks.sh
```

O instalador configura somente este repositório com `core.hooksPath=.githooks` e preserva hooks existentes, recusando sobrescrevê-los. Os arquivos são versionados; a configuração local precisa ser reaplicada em um novo clone. Não há package.json, workspace ou instalação de dependências na raiz.

Em cada `git push`, o hook executa, em sequência:

1. Backend: `pnpm --dir nexo-assist-api check` e `format:check`.
2. Frontend: `yarn --cwd nexo-assist run check` e `format:check`.

Check inclui lint, tipos, testes unitários e build. A primeira falha interrompe o hook e o push. Dependências ausentes ou versões incompatíveis de Node/pnpm/Yarn também bloqueiam, com instrução para corrigir. O hook não instala ferramentas ou pacotes. As versões dos gerenciadores vêm dos respectivos package.json; Node 24 também está definido no .nvmrc da raiz.

Para verificar sem enviar commits:

```sh
sh scripts/check-before-push.sh
# Depois da ativação, exercita o disparo pelo Git sem fazer push:
git hook run pre-push
# Testa ordem, interrupção por falha e instalação em repositórios temporários:
node --test scripts/git-hooks.test.mjs
```

Referência consultada: `.husky/pre-push` e `scripts/check-unit-tests.sh` do `sedec-movemt-api`, além do hook do `sedec-movemt-web`. A adaptação usa o mecanismo nativo do Git para coordenar os dois projetos sem adicionar Husky a um deles como proprietário da configuração compartilhada. Não foi transportada a exigência de alterar um arquivo de teste em cada conjunto de commits, nem as tags de bypass e regras do Sonar específicas da Sedec; o gate executa as suítes existentes e os checks canônicos.

O gate verifica o checkout atual. Não valida isoladamente o conteúdo exato dos commits enviados nem substitui CI ou revisão arquitetural. Docker, testes de integração/aceite e avaliação com modelo real continuam explícitos, fora do hook. [Registro da implantação e dos testes](docs/validation/git-hooks-2026-12-12.md).
