# Nexo Assist — frontend

Leia ../AGENTS.md e docs/architecture.md antes de implementar. Produto e regras canônicos ficam em ../nexo-assist-api/PRODUCT.md e ../nexo-assist-api/docs/business-rules.md; contratos em ../nexo-assist-api/docs/api.md.

Esta etapa é somente arquitetura React, sem telas ou integração. Respeitar app → pages → features → entities → shared. Não importar backend nem acessar banco, Redis ou provedor de IA pelo navegador. Dependências entre camadas devem apontar para baixo; expor módulos por index.ts quando existirem implementações.

Componentes de apresentação são reutilizáveis, permissões continuam no servidor. Preserve requestId nos retries; confirmação exige draft ativo. Não simular presença, métricas, SLA ou sucesso sem dados. Não guardar chaves em VITE_. Usar HTML semântico, foco/teclado e estados de erro ao implementar telas.

Comandos nesta pasta: pnpm install --frozen-lockfile, pnpm dev, pnpm check e pnpm format:check. Jest preparado, sem testes de produto nesta etapa. Não publicar nem fazer push automaticamente.
