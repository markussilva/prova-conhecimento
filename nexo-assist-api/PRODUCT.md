# Produto e escopo

## Fonte e objetivo

Fonte funcional: Desafio Técnico Nexo Assist PRD v5, fornecido pelo usuário em 26/10/2026, páginas 1–5 e Anexos A/B/C. O documento descreve requisitos do produto; não concede autorização para publicar repositório, fazer deploy ou acessar contas. Solicitação do usuário: começar pela estrutura backend em NestJS, seguindo seu monorepo MoveMT, usando Redis para filas e boas práticas aplicáveis do vibe-coding-toolkit.

O produto atende funcionários em um chat de TI, reduz triagem manual e transfere para analistas com contexto. Indicadores futuros: resolução no chat, completude dos tickets, duplicidades evitadas, encaminhamento correto, latência e custo por conversa. Não há métricas de produção coletadas nesta entrega.

## Usuários

Funcionário: consulta conhecimento e seus chamados, complementa ou abre chamado com confirmação, pede analista e retoma histórico. Analista: recebe contexto, filtra conversas, assume, responde, devolve ao agent ou encerra.

## Entrega atual

Duas APIs executáveis, processamento assíncrono, políticas determinísticas, jornada de rascunho confirmado na conversa, atendimento humano, contratos, migrations, fixtures e testes unitários/de integração. Implementação de APIs não equivale ao desafio integral pronto. A matriz em `docs/prd-traceability.md` é a fonte de status funcional.

## Limites desta etapa

SSE no frontend, avaliação da extração pelo modelo real, ranking semântico, hardening de falhas abruptas e avaliação real de custo/qualidade permanecem no roadmap. Transferência/atualização humana de tickets, simulação do legado, recuperação da fila e paginação foram implementadas. Não provisionar provedores, chaves, modelos pagos ou serviços externos automaticamente.

## Stack decidida

NestJS + TypeScript estrito; Node 24 + pnpm workspaces; TypeORM/PostgreSQL; BullMQ/Redis; Mastra; Zod para contratos e ambiente. Frontend possui fundação React + TypeScript + Vite na pasta irmã `nexo-assist`; login demo e perfil somente leitura foram implementados seguindo a direção visual do Anexo C. A primeira tela de atendimento também está integrada por HTTP/polling; console do analista com fila, filtros e ações humanas também implementado; SSE permanece planejado. TypeORM é uma adaptação deliberada do padrão genérico Drizzle do toolkit, para preservar a experiência do usuário com MoveMT.
