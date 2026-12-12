# Nexo Assist — frontend

React + TypeScript + Vite, independente do monorepo backend. Telas responsivas de login, perfil e atendimento inspiradas no protótipo, integradas à Assist API. Console do analista e integração SSE permanecem pendentes.

## Executar

Requer Node 24 e Yarn 1.22.22. Execute nesta pasta:

```sh
yarn install --frozen-lockfile
yarn dev
```

Abra http://127.0.0.1:5173. Para autenticar, o backend precisa estar ativo na porta 3000; siga [o setup do backend](../nexo-assist-api/docs/setup.md). Vite encaminha /api para a Assist API. Se precisar alterar a URL pública, copie .env.example para .env.local e ajuste VITE_ASSIST_API_URL.

## Testar o acesso

Use markus@nexo.example, ana@nexo.example, bruno@nexo.example ou carla@nexo.example, com qualquer senha não vazia. O botão “Usar conta de exemplo” preenche o e-mail de Ana; a senha continua sendo preenchida pelo usuário. Este é o contrato demo, desativado pelo backend em produção.

Após autenticar, a aplicação abre Atendimento. A navegação lateral permite consultar Meu perfil; nome, e-mail e papel vêm de GET /api/v1/auth/me. Os dados são somente leitura, e a saída retorna ao login. O token fica apenas em memória e é descartado ao sair ou recarregar; senha não é persistida. Recuperação de senha e login público de analista não foram implementados.

## Verificar

```sh
yarn run check
yarn format:check
```

Check executa lint, tipos, Jest e build. [Evidências e limites](docs/quality.md). Fontes visuais via Google Fonts, com fallback local de sistema. O preview de build não replica o proxy Vite: a hospedagem futura precisará encaminhar /api ou configurar CORS deliberadamente.

Consulte [arquitetura](docs/architecture.md) e [roadmap](docs/roadmap.md). Backend e frontend mantêm instalações e lockfiles independentes.

## Primeiro atendimento

Na tela inicial, as sugestões preenchem o campo de mensagem sem enviar automaticamente. Clique Enviar mensagem ou use Enter; Shift+Enter insere uma nova linha. A conversa só é criada no primeiro envio. Nova conversa volta à abertura sem gravar uma conversa vazia. Conversas anteriores consulta o histórico da sua conta; a listagem e as mensagens antigas têm paginação.

Mensagens e comandos usam UUID por operação. Em falha sem confirmação, Tentar enviar novamente conserva o mesmo UUID e conteúdo; não dispara uma nova mensagem. Limites e permissões continuam no servidor. Perfil e atendimento compartilham layout; navegar entre eles preserva texto e conversa durante a sessão.

Atualização nesta etapa: consultas autenticadas a cada 2 segundos enquanto o atendimento está aberto. SSE ainda não foi integrado. O worker do backend deve estar ativo para produzir respostas. Com LLM_MODE=disabled, a resposta real encaminha para atendimento humano: o formulário então envia informações por human-messages, sem inferência. Nenhum modelo pago foi ativado.

Cards de chamados, artigos, opções e rascunhos têm renderizadores e comandos explícitos. A abertura/confirmação conversacional completa com modelo real ainda requer aceite próprio; não confundir os testes determinísticos ou de contrato com avaliação de IA.

## Console do analista

No backend, gere o token demo com `pnpm --filter @nexo/assist demo:analyst-token`. Na tela de login, abra “Acesso de analista — demonstração local”, informe o token e escolha “Abrir console”. A aplicação confirma a identidade/papel em `/auth/me`; o token não fica na URL ou em armazenamento persistente. Não compartilhe tokens ou capturas do terminal que os contenham.

O console abre em “Aguardando analista”. Filtre por estado e por “Todos os analistas”/“Atribuídas a mim”; selecione uma conversa para consultar resumo, histórico, decisões e blocos persistidos em modo leitura. Use “Carregar mais conversas”, “Carregar mensagens anteriores” e os botões de atualização quando necessário. Lista vazia não significa falha. Sessão expirada exige novo acesso.

Em espera, use “Assumir atendimento”. Somente o analista atribuído pode enviar respostas, devolver ao assistente ou encerrar uma conversa em atendimento humano. Também é possível encerrar uma conversa em espera. Devolver e encerrar exigem confirmação na tela; encerrar conversa não resolve tickets. A atualização do console é manual; SSE pertence à task 4. Não existe login de analista por senha nem diretório de analistas nesta etapa.

Durante o atendimento, envie respostas pelo formulário “Resposta ao funcionário” (até 4.000 caracteres). Cada nova resposta recebe um requestId; retry mantém o mesmo ID/conteúdo. Se o envio ficar incerto, use “Verificar resultado” ou “Tentar enviar a mesma resposta”; “Parar de tentar este envio” encerra a tentativa local, sem desfazer uma mensagem já recebida pelo servidor. Para transições incertas, a tela consulta o estado atual e não repete o POST automaticamente.

A troca de conversa, filtros e navegação para perfil fica bloqueada durante operação pendente ou incerta. Sair da conta/recarregar descarta o estado em memória; consulte o histórico antes de repetir qualquer operação. Depois de assumir, a conversa sai do filtro “Aguardando analista”, mas permanece aberta no detalhe. Para encontrá-la na fila, selecione “Em atendimento humano” e “Atribuídas a mim”. Novas mensagens do funcionário são consultadas por “Atualizar histórico”; SSE continua na task 4.

## Perfil somente leitura — revisão e aceite

Funcionário e analista acessam Meu perfil pela navegação da própria jornada. Nome, e-mail e papel são confirmados por GET /auth/me; a página informa o método de acesso correspondente. Os dados não são editáveis.

Abrir o perfil, usar Atualizar perfil ou retomar foco/visibilidade nessa página dispara nova consulta autenticada. Em falha recuperável, Tentar novamente refaz a leitura; o rascunho não enviado do atendimento do funcionário permanece em memória durante essa navegação. Em 401, os dados são ocultados e a navegação fica bloqueada até Voltar ao login. A expiração é detectada nessas consultas; não há refresh token ou temporizador contínuo. Sair/recarregar descarta a sessão local.
