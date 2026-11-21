# Nexo Assist — frontend

Estrutura inicial de React + TypeScript + Vite para o MVP. **Somente arquitetura:** o bootstrap monta um App vazio. Não há telas, login, roteamento funcional ou chamadas de API implementadas.

## Preparar

Requer Node 24 e pnpm 10.34.0. Execute nesta pasta:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra http://127.0.0.1:5173. Uma página vazia é o resultado esperado nesta etapa. Ao implementar integração, copie .env.example para .env.local se precisar sobrescrever a configuração pública. O proxy de desenvolvimento /api aponta para a Assist API em http://127.0.0.1:3000; o backend deve ser iniciado separadamente na pasta irmã nexo-assist-api.

```sh
pnpm check
pnpm format:check
```

Lint, tipos, Jest e build estão configurados. Jest permite ausência de testes explicitamente nesta fundação: saída “No tests found” não significa teste funcional aprovado. O preview do build não replica o proxy de desenvolvimento; o ambiente que hospedar a aplicação precisará encaminhar /api ou configurar CORS deliberadamente.

Leia a [arquitetura](docs/architecture.md), o [plano](docs/roadmap.md) e as [verificações](docs/quality.md). O backend permanece com instalação e lockfile próprios; este frontend não faz parte do workspace pnpm do backend.
