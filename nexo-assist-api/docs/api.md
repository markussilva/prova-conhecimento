# Contratos HTTP implementados

Prefixo `/api/v1`; Bearer JWT obrigatório salvo login demo. Swagger em `/docs` em cada API. Schemas de body são gerados a partir do Zod para OpenAPI 3.0. Responses ainda não têm modelos Swagger detalhados; este documento e os tipos do domínio complementam essa limitação.

## Assist — porta 3000

| Método | Caminho                          | Entrada / saída                                                                                |
| ------ | -------------------------------- | ---------------------------------------------------------------------------------------------- |
| POST   | `/auth/login`                    | `{email,password}` → `{accessToken}`; fixture employee, qualquer senha não vazia; produção 403 |
| POST   | `/conversations`                 | Sem payload obrigatório → conversa agent do usuário                                            |
| GET    | `/conversations`                 | Próprias conversas; analista vê últimas 50 globais                                             |
| GET    | `/conversations/:id`             | `{conversation,messages}` com traces das respostas; dono ou analista                           |
| GET    | `/conversations/:id/events`      | SSE autenticado `event: conversation`; `data` contém snapshot JSON quando muda                 |
| POST   | `/conversations/:id/messages`    | `{requestId: UUID,content: string}` → mensagem persistida, 202                                 |
| POST   | `/conversations/:id/transitions` | `{action,summary?}` → conversa atualizada; ações `handoff`, `claim`, `release`, `close`        |

O cliente gera e reutiliza `requestId` para repetir **o mesmo envio**, sem gerar UUID novo no retry. Mesma chave com conteúdo diferente é 409. Apenas um envio pode estar pendente por conversa; outro envio dá `MESSAGE_PROCESSING`. O endpoint de mensagens do agent recusa estado diferente de agent com `AGENT_PAUSED`; no atendimento humano usar `human-messages`; após 30 mensagens do funcionário dá `MESSAGE_LIMIT`. Transferência pode ser pedida explicitamente pelo endpoint mesmo se a mensagem pendente falhar.

Analista deve usar token local gerado por `pnpm --filter @nexo/assist demo:analyst-token`. O funcionário não pode pedir papel de analista no login. `claim`, `release` e `close` dependem de papel, estado e atribuição.

## Chamados — porta 3001

| Método | Caminho                       | Entrada / saída                                                                              |
| ------ | ----------------------------- | -------------------------------------------------------------------------------------------- |
| GET    | `/tickets`                    | Até 50 tickets do proprietário autenticado                                                   |
| POST   | `/tickets/drafts`             | Payload abaixo → draft com prioridade, operação, alvo, versão e expiração                    |
| POST   | `/tickets/drafts/:id/confirm` | ID do snapshot exibido → ticket criado/atualizado/reaberto; repetição retorna o mesmo ticket |
| GET    | `/knowledge?q=VPN`            | Até 5 artigos com `id`, `title`, `content`, `tags`                                           |

Exemplo do body de preparação:

```json
{
  "title": "VPN sem conexão",
  "description": "A VPN não conecta no notebook desde o início da manhã.",
  "type": "INC",
  "category": "Rede e VPN",
  "affected": "Ana, notebook corporativo",
  "problemKey": "vpn-notebook-ana",
  "impact": {
    "affectedScope": "person",
    "stopped": true,
    "commitmentToday": false,
    "workaround": false
  }
}
```

Mostrar o draft completo antes de confirmar. A prioridade desse exemplo é `high`; o cliente não define prioridade diretamente. `type`: INC/REQ; categorias fechadas pelo Anexo A. A chave `problemKey` é explícita, opaca e exata na fundação; usar a mesma chave para o mesmo problema do mesmo dono. Não há detecção semântica garantida.

O serviço identifica alvo aberto da mesma chave ou resolvido até 7 dias. O draft responde com `operation` (`create`, `update`, `reopen`), `target_id`, `target_version`, `priority`, `payload` e `expires_at`. A confirmação não aceita novo payload. `DRAFT_EXPIRED`/`DRAFT_STALE` geram 409; outro dono recebe 404.

Respostas de ticket incluem `id` UUID, `draft`, `priority`, `status`, `version`, `created_at`, `updated_at`, `deadline` e `resolved_at`. IDs amigáveis INC/REQ sequenciais ainda não foram implementados. Enum de status desta base: `open`, `waiting`, `resolved`; estados adicionais do legado deverão ser mapeados explicitamente.

## Decisões

Uma mensagem assistant contém `trace`:

```json
{
  "intent": "knowledge",
  "action": "search_knowledge",
  "confidence": 0.92,
  "reason": "Pedido de orientação sobre VPN.",
  "ruleIds": ["RN-09", "RN-08"],
  "sourceIds": ["vpn-809"],
  "promptVersion": "triage-v2",
  "model": "identificador-configurado"
}
```

Exemplo de formato, não resultado de inferência executada. `sourceIds` vêm das ferramentas realmente executadas; não são aceitos do modelo. `reason` é explicação curta para auditoria; não há raciocínio privado. A ação salva é a ação efetiva, podendo divergir da intenção por regras e disponibilidade. `model=disabled` identifica o modo local sem LLM.

## Erros e limites

400 para dados inválidos; 401 sem sessão/token válido; 403 para papel ou atribuição insuficiente; 404 para recurso inexistente/inacessível; 409 para conflito de estado, idempotência, limite ou draft inválido. Erro de dependência no worker sofre retry e não resulta em resposta de sucesso fictícia. Bodies HTTP limitados a 64KB; mensagem de funcionário a 4.000 caracteres, descrição de ticket a 5.000. Listagens possuem limite fixo; filtros de conversa por `state` e `analystId` estão disponíveis; paginação por cursor está disponível nas conversas, mensagens e listagem própria de tickets.

## Novos contratos da conversa

- `POST /conversations/:id/commands` → 202, body `{requestId, command}`. `command` é `{type:"select_ticket", ticketId}`, `{type:"confirm_draft", draftId}` ou `{type:"cancel_draft", draftId}`. Não enviar ownerId. IDs são UUIDs; usar o ID de draft recebido no bloco de resposta. Erro `DRAFT_NOT_ACTIVE` é 409 antes do enqueue.
- `POST /conversations/:id/human-messages` → 201, body `{requestId,content}`. Funcionário dono em waiting/human ou analista atribuído em human. Retentativa reutiliza requestId/conteúdo. Não gera inferência/outbox.
- `GET /conversations?state=human&analystId=<UUID>` filtra conversas mantendo escopo do usuário; até 50 resultados.
- `GET /conversations/:id/tickets` → lista dos tickets do funcionário atendido, somente ao analista atribuído com a conversa em human; retorna 403 para funcionário, outro analista ou após release/close.

Cada mensagem possui `response`, um array de blocos com `type`: `question` (field/options), `ticket_list` (tickets), `draft` (draft completo), `ticket` (ticket confirmado) ou `articles` (artigos reais). Históricos SSE carregam os mesmos blocos persistidos. Role `analyst` identifica mensagens humanas; `sender_id` registra autoria. `conversation.context` expõe o contexto persistido para retomada.

Exemplo de confirmação, substituindo os valores pelos UUIDs recebidos/gerados:

```json
{
  "requestId": "00000000-0000-4000-8000-000000000001",
  "command": {
    "type": "confirm_draft",
    "draftId": "00000000-0000-4000-8000-000000000002"
  }
}
```

No endpoint de comando, uma confirmação é uma mensagem do funcionário e conta para o limite da conversa. O worker executa confirmação/cancelamento sem consultar LLM. Draft expirado/stale vira resposta `draft_conflict`, sem sucesso fictício, mantendo fatos para revisão. A chamada direta ao serviço Chamados continua retornando 409 nesses casos.

SSE termina ao expirar o JWT. Reconectar com nova sessão válida; token não deve estar na URL. O frontend ainda precisará renderizar os blocos e os estados documentados.

## Operações humanas no legado

`POST /conversations/:id/tickets/:ticketId/actions`, somente ao analista atribuído em human:

```json
{
  "requestId": "00000000-0000-4000-8000-000000000001",
  "expectedVersion": 1,
  "kind": "comment",
  "note": "Primeira resposta do suporte."
}
```

kind: comment (atualização), transfer (waiting) ou resolve (resolved). A resposta contém actionId, ticketId, status, version e deadline ISO UTC. Cada operação renova SLA e registra autoria/conversa; a descrição original permanece intacta. Confirmar transferência não libera automaticamente a conversa: seu lifecycle continua explícito. Outro analista/funcionário recebe 403; ticket alheio recebe 404; versão obsoleta/retry com payload diferente recebe 409. Após release/close, novas ações não são autorizadas.

No legado, `POST /tickets/:id/actions` exige delegação interna assinada, limitada àquela ação/ticket; um token comum de funcionário ou analista não basta. `GET /tickets/:id/actions` retorna até 100 registros de auditoria do próprio funcionário.

## Paginação

- `GET /conversations?limit=20&before=<conversationId>`; mantém filtros e ownership. Ordenação por criação/id decrescentes, resposta array; usar o último ID como próximo before.
- `GET /tickets?limit=20&before=<ticketId>` no serviço Chamados; mesma ordenação e escopo próprio, resposta array.
- `GET /conversations/:id?limit=20&before=<messageId>`; busca mensagens mais recentes anteriores ao cursor e entrega o lote em ordem cronológica. `messagesPage.nextBefore` informa o próximo cursor ou null. Sem query, retorna as últimas 100 mensagens. SSE usa essa janela recente; histórico anterior é recuperado pelo GET paginado.

Limites 1..100; listas usam default 50. Cursor desconhecido ou fora do escopo retorna 404, valor malformado retorna 400. Paginação é por criação/id; mudanças posteriores em tickets não tornam a ordem dependente de updated_at. Histórico de ações do legado mantém limite fixo de 100 nesta etapa.

## Operação da fila

`GET /operations/queues` e `POST /operations/messages/:id/retry` exigem papel analyst. Retry recebe `{requestId}` e retorna 202 requested após commit do pedido; não depende de Redis para aceitar. Mensagem respondida, cancelada ou conversa fora de agent dá 409. Solicitação repetida com a mesma chave é idempotente. Consulte [operação](operations.md) para limites e recuperação.

## Perfil do usuário atual

GET /api/v1/auth/me na Assist API exige Bearer JWT. Retorna somente `{id,name,email,role}` da identidade autenticada, com Cache-Control: no-store. Os nomes vêm das fixtures demo; tokens continuam contendo somente os claims necessários de identidade, sem perfil adicional. Sem token válido ou para identidade que não corresponda às fixtures, retorna 401.

Não recebe usuário alvo por body, path ou query. Não existe edição de perfil ou redefinição de senha. GET /auth/me?id=<outro-id> continua consultando somente o sub autenticado, sem ampliar acesso. Não há migration: os dados continuam nas identidades demo.
