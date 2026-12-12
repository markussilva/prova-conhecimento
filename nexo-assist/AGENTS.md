# Nexo Assist — frontend

Leia ../AGENTS.md e docs/architecture.md antes de implementar. Produto e regras canônicos ficam em ../nexo-assist-api/PRODUCT.md e ../nexo-assist-api/docs/business-rules.md; contratos em ../nexo-assist-api/docs/api.md.

Login demo, perfil e primeira tela de atendimento implementados; console do analista com consulta e ações de atendimento implementado; SSE e aceite com modelo real permanecem no roadmap. Respeitar app → pages → features → entities → shared. Não importar backend nem acessar banco, Redis ou provedor de IA pelo navegador. Dependências entre camadas devem apontar para baixo; expor módulos por index.ts quando existirem implementações.

Componentes de apresentação são reutilizáveis, permissões continuam no servidor. Preserve requestId nos retries; confirmação exige draft ativo. Não simular presença, métricas, SLA ou sucesso sem dados. Não guardar chaves em VITE_. Usar HTML semântico, foco/teclado e estados de erro ao implementar telas.

Comandos nesta pasta: yarn install --frozen-lockfile, yarn dev, yarn run check e yarn format:check. Jest cobre contratos e jornadas locais de autenticação, perfil e console; consulte docs/quality.md para evidências. Não publicar nem fazer push automaticamente.

Perfis especializados em `.agents/roles/`: `frontend`, `qa-e2e` e `accessibility`. Leia o [índice e os apontamentos da adaptação do Agency Agents](.agents/roles/README.md) antes de utilizá-los. São instruções de trabalho; não instalam ferramentas nem iniciam agentes automaticamente. Delegação depende de autorização da sessão e das ferramentas disponíveis.
