# Plano do frontend

- [x] Separar frontend e backend em diretórios irmãos.
- [x] Preparar bootstrap React/TypeScript/Vite, aliases, lint e Jest.
- [x] Definir camadas e responsabilidades reutilizáveis.
- [ ] Definir rotas e transporte autenticado para jornadas; provider de sessão em memória já implementado para login.
- [x] Implementar login demo responsivo, mostrar senha, erros/loading, sessão em memória e saída, integrado ao backend local.
- [x] Implementar perfil somente leitura, layout autenticado e consulta protegida da identidade.
- [x] Implementar primeira tela de atendimento: boas-vindas, envio, histórico, retomada, navegação e estados humanos.
- [x] Escrever renderizadores de cards, artigos, opções e drafts com comandos de confirmação/cancelamento.
- [ ] Validar jornadas completas dos cards/drafts no navegador com interpretação controlada e, separadamente, modelo real.
- [x] Task 1 — console do analista: fila, filtros por estado/atribuição, resumo, histórico e paginação, com acesso por token demo validado no servidor.
- [x] Task 2 — atendimento do analista: assumir, responder, devolver e encerrar; confirmação explícita, conflitos e retry idempotente de resposta.
- [x] Task 3 — perfil somente leitura revisado para funcionário/analista; revalidação, retry, preservação do rascunho e aceite de expiração/reautenticação.
- [x] Integrar HTTP autenticado, atualização por polling e retry com requestId preservado.
- [ ] Task 4 — integrar SSE autenticado, expiração e reconexão do stream; concluir validação visual, acessibilidade e jornadas.
- [ ] Validar permissões, acessibilidade, responsividade e jornadas reais.

Perfil somente leitura foi incluído por solicitação explícita. Edição de dados, reset de senha, presença e métricas não fazem parte dessa entrega. Regras funcionais permanecem nos documentos canônicos do backend.
