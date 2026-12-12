# Arquitetura do frontend

## Escopo

React com TypeScript estrito e Vite, em projeto independente ao lado de nexo-assist-api, mantendo um único repositório Git no diretório pai. Não foi criado monorepo de UI nem pacote packages/ui: só há um consumidor por enquanto. Login, perfil e primeira tela de atendimento estão implementados; console com consulta e ações humanas também implementado; SSE e aceite conversacional completo com modelo real permanecem pendentes.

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

Direção permitida: app → pages → features → entities → shared. Uma camada pode usar qualquer camada inferior; nunca o inverso. Evitar dependências entre features; a página faz a composição. Os READMEs reservam responsabilidades das áreas ainda não implementadas; o login possui API, formulário e estado de sessão separados. Aliases @/ apontam para src/ no Vite, TypeScript e Jest.

Não copiar clean architecture do servidor para cada botão. Separar apresentação, estado e acesso HTTP dentro da funcionalidade quando houver código. Regras de negócio e efeitos persistidos continuam no backend; o frontend apresenta os resultados e envia comandos explícitos.

## Reutilização

shared/ui já possui Button, Brand e Icon. Campos, badges, avatar, modal e feedback serão extraídos quando houver reutilização real. entities/ticket: cards e prioridade/prazo retornados pela API. entities/conversation: mensagens e histórico. features/conversation: envio e acompanhamento; features/ticket-confirmation: confirmar/cancelar; features/human-attendance: claim, resposta, release e close. As páginas de funcionário e analista compartilham apresentação, mantendo ações condicionadas por papel e estado.

Sem cliente de estado remoto, roteador ou biblioteca visual escolhidos antecipadamente; serão adicionados quando necessários. React StrictMode está habilitado. App compõe SessionProvider e escolhe LoginPage ou Workspace autenticado. O Workspace mantém perfil, estado de navegação e controlador da conversa; EmployeeLayout compõe navegação para Atendimento e Meu perfil.

## Integração HTTP e sessão

Contrato canônico: [API](../../nexo-assist-api/docs/api.md). O frontend acessará HTTP/SSE, nunca imports do backend, PostgreSQL, Redis ou Mastra. Vite faz proxy local /api para Assist; portas e servidor são locais. Proxy não cobre preview nem produção.

JWT somente em header autorizado, nunca em URL ou logs. O token de login é mantido apenas em memória pelo SessionProvider, em app/providers, com contexto/hook em entities/session. Reload ou saída o descartam; a senha nunca é persistida. Após o login, a aplicação abre Atendimento, com navegação local para Meu perfil. Ainda não há roteador ou deep links. O analista acessa com token demo validado em /auth/me. Não há refresh token, remember-me ou login público de analista por senha; o perfil revalida a sessão ao abrir, atualizar ou retomar foco; 401 exige novo acesso. As jornadas remotas também tratam 401; reconexão SSE permanece pendente. SSE entrega snapshots e termina com JWT expirado. Definir reconexão, cancelamento e deduplicação por IDs persistidos. EventSource nativo não aceita o header Bearer exigido; usar transporte compatível ao implementar.

Gerar requestId por nova operação, reutilizá-lo no retry da mesma operação. HTTP 202 não significa processamento concluído. Confirmar draft recebido e ativo; 409 exige tratamento, não novo sucesso local. Não recalcular SLA no navegador nem prometer prazo fictício.

## Relação com o protótipo

Referência: [nexo.pen](https://app.pen.dev/s/swhm7Xfy1krKDIc-QyqE9J8ZI2xFB0qbNvHIncCXcLg), seis quadros desktop analisados. MVP planejado: login demo, chat do funcionário e console do analista. Perfil somente leitura possui contrato próprio; edição, redefinição de senha, presença, digitando, não lidas e códigos amigáveis continuam indisponíveis. No backend atual, painel de tickets exige atendimento human atribuído, e release exige human; respeitar essas restrições mesmo quando o desenho sugere outra ação.

Login possui layout responsivo, labels, foco de erro, mostrar/ocultar senha, submit desabilitado durante carregamento e timeout de 15 segundos. Ainda definir expiração e reconexão para as próximas telas. O login foi conferido visualmente em desktop e celular e integrado ao backend local; isso não comprova fidelidade pixel a pixel nem as jornadas futuras de chat/console.

## Login

features/authentication/api/login.ts encapsula POST /auth/login e erros de rede/401/403/servidor/resposta inválida. O formulário normaliza e-mail, usa validação nativa required/type=email e encaminha somente sessão confirmada pelo servidor. A tela de apresentação contém exemplo ilustrativo de conversa, sem números de desempenho, presença ou prazos fictícios. Não foram criados endpoints, migrations ou dependências de runtime novas.

## Perfil somente leitura

entities/session/api/get-profile.ts consome GET /auth/me com Bearer e cache no-store, valida a resposta e distingue 401 de falhas recuperáveis. useProfile cancela requests antigos e ao desmontar, limita espera a 10 segundos e oferece retry. O perfil é reconsultado ao abrir a página, pelo botão Atualizar perfil e ao retomar foco/visibilidade enquanto essa página está ativa. Nome e papel são retornados pelo backend, sem inferência a partir do e-mail ou uso do JWT como fonte de apresentação.

App coordena os dados entre EmployeeLayout (barra lateral, breadcrumb, identidade e saída) e ProfilePage (composição dos cards). Após autenticar, foco vai ao conteúdo; o layout inclui link para pular a navegação. Sem novas dependências, roteador ou persistência de sessão. Perfil não exibe tokens ou IDs internos e não permite edição. Senha está explicitamente indisponível no modo demo.

## Atendimento inicial

features/conversation/model/use-conversation mantém estado da conversa, texto do compositor e envio pendente. A página compõe boas-vindas, histórico, linha do tempo e compositor; entidades/conversation representam os contratos e os blocos retornados. shared/api/request centraliza Bearer, timeout de 10 segundos, erros sanitizados e no-store. Não há import de código do backend ou dependência nova.

Nenhum POST ocorre por montagem/render. Conversa é criada sob ação explícita de envio, com bloqueio síncrono de duplo clique. O requestId e payload do envio permanecem em memória até confirmação; uma falha incerta permite retry da mesma operação e bloqueia troca de conversa. Falhas HTTP definitivas liberam a revisão do estado. Criação de conversa não possui idempotência no backend: falha ambígua nessa etapa exige consultar o histórico antes de repetir; não há retry automático dessa criação. Recarregar/sair descarta o estado local, mas os históricos persistidos continuam disponíveis após novo login.

A consulta inicial/listagem de histórico é disparada por interação. A conversa selecionada é atualizada por GETs sequenciais a cada 2 segundos, sem sobreposição de polling, enquanto a página está ativa; ao ir ao perfil ou sair, o polling é cancelado. Isso é polling, não SSE ou streaming de tokens. Mensagens de páginas antigas são mescladas por ID sem duplicação com a janela recente.

Enquanto há resposta automática pendente, o compositor aguarda e oferece encaminhamento humano. Waiting/human usam human-messages; closed bloqueia escrita. O contador vem do servidor e o limite de 30 também é aplicado no backend. Perguntas e seleções geram ações do funcionário; confirmar/cancelar usa o draft ativo, sem construir um payload novo ou interpretar texto como autorização. Textos, fontes e cards são exibidos como texto React, sem HTML do servidor.

Os renderizadores de rascunho e artigos foram escritos e a validação estrutural possui testes; os fluxos completos dependentes de IA ainda não foram exercitados no navegador com modelo real. O teste local usou modo disabled para validar persistência, encaminhamento e mensagens humanas sem custo de provedor.

## Console de consulta do analista — task 1

A aplicação aguarda GET /auth/me antes de montar a jornada por papel; employee abre Atendimento e analyst abre Console do analista. O formulário local de token em features/authentication valida o papel no servidor antes de criar sessão; token fica mascarado e somente em memória. Funcionário não obtém papel por parâmetro do login. APIs continuam responsáveis pela autorização.

features/analyst-console mantém a fila, filtros, seleção e carregamento do histórico. pages/analyst-console compõe a interface; entities/conversation fornece os mesmos contratos de leitura e timeline, com autoria do funcionário adequada à visão do analista e comandos desabilitados. Filtro inicial waiting; estados opcionais e atribuição todos/a mim são enviados ao servidor, inclusive ao paginar. Não há endpoint de diretório de analistas: a UI não inventa nomes/opções de outros analistas. Resumo vem de conversation.summary; nomes de funcionários não são inferidos de UUIDs.

A fila usa páginas de 20 por cursor, sem total global fictício. Histórico carrega a janela recente e permite mensagens anteriores; mesclagem por ID evita duplicação. Trocar filtro reinicia cursor/seleção e cancela a leitura anterior; respostas tardias são descartadas. Atualização da fila e do histórico é manual nesta etapa; SSE pertence à task 4. 401 pede novo acesso; demais falhas permitem retry. A task 1 não incluiu ações de atendimento, consulta restrita de tickets ou alterações de backend; as ações foram adicionadas pela task 2 abaixo.

O EmployeeLayout é reutilizado com rótulos por papel. O controlador do chat do funcionário permanece montado durante a navegação para perfil, preservando conversa/texto da sessão. O console é remontado ao voltar do perfil, retomando o filtro inicial. O protótipo remoto não pôde ser consultado nesta rodada; a composição segue os componentes e estilos existentes e não comprova fidelidade ao Anexo C.

## Atendimento humano no console — task 2

A mesma feature analyst-console coordena leitura e escrita para evitar estados independentes conflitantes. AttendanceActions fornece confirmação inline e compositor; entities/conversation encapsula transitions e human-messages, sem imports do backend. Waiting permite claim/close; human permite resposta/release/close somente se analyst_id corresponder ao perfil autenticado. Agent e closed ficam para consulta. Autorização efetiva e concorrência continuam no servidor.

Uma trava síncrona impede cliques simultâneos. Antes da mutação, leituras anteriores são canceladas; navegação/filtros/seleção ficam bloqueados até confirmação ou resolução da incerteza. O layout recebe o bloqueio da página. Há aviso beforeunload enquanto a operação está pendente; logout e reload ainda descartam memória. Foco vai ao compositor após assumir/enviar e ao feedback após devolver/encerrar. Confirmações inline recebem foco e explicam efeitos sem resolver tickets implicitamente.

Resposta humana usa UUID por operação e snapshot do conteúdo. HTTP 201 validado confirma envio; a mensagem é incorporada por ID antes do GET de atualização. Falha apenas no GET posterior mantém sucesso já confirmado e bloqueia novas ações até atualização válida. Erros definitivos 403/409 recarregam estado/atribuição, sem mostrar sucesso; 401 pede novo acesso. Falha de rede/5xx/resposta inválida conserva a operação em memória. Retry consulta primeiro o histórico recente pelo request_id e, se necessário e ainda atribuído ao analista, reenvia o mesmo payload. Histórico fora da janela recente pode exigir paginação/manual; nunca se presume ausência definitiva por não encontrar uma mensagem na janela.

Transições existentes não possuem requestId/versionamento esperado no contrato: não há replay automático em resultado incerto. “Verificar resultado” consulta o estado atual e libera revisão explícita, sem afirmar qual request produziu o estado observado. “Parar de tentar este envio” só abandona um retry de mensagem local; não cancela escrita remota. Mudanças de estado atualizam/removem a conversa da fila conforme os filtros, preservando o detalhe selecionado. Atualização após ações e consulta manual do histórico permanecem HTTP; SSE e reconexão automática continuam na task 4.

Não foram adicionadas operações de tickets, mudanças de contrato, migrations, dependências ou lockfiles nesta task. A devolução permite futuras mensagens do assistente; não envia mensagem de inferência automaticamente.

## Perfil somente leitura — revisão e aceite — task 3

A identidade já confirmada pelo servidor é mantida separada do estado de leitura do perfil, vinculada ao mesmo accessToken em memória. Durante revalidação/erro transitório, essa identidade mantém a jornada correta montada; a página mostra loading/erro sem reapresentar campos desatualizados. O EmployeeWorkspace continua montado ao navegar e revalidar o perfil, preservando o texto ainda não enviado. Ao trocar o token, a identidade anterior deixa de ser utilizável imediatamente; respostas antigas ou de consultas canceladas são descartadas. Não há mudança de contrato HTTP ou uso do JWT como fonte de nome/papel.

401 remove a identidade validada, oculta dados pessoais e bloqueia navegação para jornadas remotas até novo login. O perfil oferece Voltar ao login em vez de retry do token inválido; não há reconsulta automática por foco após 401. A detecção ocorre nas consultas autenticadas, sem temporizador contínuo de expiração. O skip link aponta para o conteúdo realmente montado também durante o carregamento inicial. O foco vai ao conteúdo após sucesso e ao alerta em falha.

Dados pessoais continuam em dl, sem formulário de edição, IDs internos ou credenciais. Acesso e segurança apresenta Login de demonstração para funcionário e Token de analista para analista; não oferece redefinição de senha para acesso por token. Atualizar perfil somente executa GET /auth/me. Não há endpoint novo, persistência de token, dependência ou lockfile alterado. Evidências e limites estão em docs/quality.md; auditoria global de acessibilidade/fidelidade e SSE continuam na task 4.
