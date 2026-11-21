# Arquitetura do frontend

## Escopo

React com TypeScript estrito e Vite, em projeto independente ao lado de nexo-assist-api, mantendo um único repositório Git no diretório pai. Não foi criado monorepo de UI nem pacote packages/ui: só há um consumidor por enquanto. Não há implementação das telas do protótipo nesta etapa.

## Camadas e dependências

```text
src/
  app/              Bootstrap, providers, rotas e layouts
  pages/            Composição de telas
  features/         Ações e jornadas do usuário
    authentication/
    conversation/
    ticket-confirmation/
    human-attendance/
  entities/         Dados e componentes de leitura de negócio
    session/
    conversation/
    ticket/
  shared/           Infraestrutura de interface reutilizável
    ui/
    api/
    config/
    hooks/
    lib/
    styles/
    types/
```

Direção permitida: app → pages → features → entities → shared. Uma camada pode usar qualquer camada inferior; nunca o inverso. Evitar dependências entre features; a página faz a composição. Os READMEs reservam responsabilidades, sem DTOs, serviços ou componentes vazios para simular implementação. Aliases @/ apontam para src/ no Vite, TypeScript e Jest.

Não copiar clean architecture do servidor para cada botão. Separar apresentação, estado e acesso HTTP dentro da funcionalidade quando houver código. Regras de negócio e efeitos persistidos continuam no backend; o frontend apresenta os resultados e envia comandos explícitos.

## Reutilização planejada

shared/ui: botões, campos, badges, avatar, modal e feedback. entities/ticket: cards e prioridade/prazo retornados pela API. entities/conversation: mensagens e histórico. features/conversation: envio e acompanhamento; features/ticket-confirmation: confirmar/cancelar; features/human-attendance: claim, resposta, release e close. As páginas de funcionário e analista compartilham apresentação, mantendo ações condicionadas por papel e estado.

Sem cliente de estado remoto, roteador ou biblioteca visual escolhidos antecipadamente; serão adicionados quando necessários. React StrictMode está habilitado. O App retorna null intencionalmente.

## Integração futura

Contrato canônico: [API](../../nexo-assist-api/docs/api.md). O frontend acessará HTTP/SSE, nunca imports do backend, PostgreSQL, Redis ou Mastra. Vite faz proxy local /api para Assist; portas e servidor são locais. Proxy não cobre preview nem produção.

JWT somente em header autorizado, nunca em URL ou logs. Definir ciclo de sessão antes de implementar persistência; não pressupor refresh token ou login de analista, hoje inexistentes como fluxo público. SSE entrega snapshots e termina com JWT expirado. Definir reconexão, cancelamento e deduplicação por IDs persistidos. EventSource nativo não aceita o header Bearer exigido; usar transporte compatível ao implementar.

Gerar requestId por nova operação, reutilizá-lo no retry da mesma operação. HTTP 202 não significa processamento concluído. Confirmar draft recebido e ativo; 409 exige tratamento, não novo sucesso local. Não recalcular SLA no navegador nem prometer prazo fictício.

## Relação com o protótipo

Referência: [nexo.pen](https://app.pen.dev/s/swhm7Xfy1krKDIc-QyqE9J8ZI2xFB0qbNvHIncCXcLg), seis quadros desktop analisados. MVP planejado: login demo, chat do funcionário e console do analista. Perfil/senha, presença, digitando, não lidas e códigos amigáveis não são funcionalidades comprovadas do backend. No backend atual, painel de tickets exige atendimento human atribuído, e release exige human; respeitar essas restrições mesmo quando o desenho sugere outra ação.

Definir responsividade, acessibilidade, loading, erro, expiração e reconexão na etapa de implementação. Nenhuma fidelidade visual, jornada real ou integração foi validada nesta fundação.
