import { ApiError, requestJson } from '@/shared/api/request';
import type {
  Conversation,
  ConversationCommand,
  ConversationSnapshot,
  PendingWrite,
  Message,
  ConversationState,
  AnalystTransition,
} from '../model/types';
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
const uuid = (value: unknown) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');
function ticket(value: unknown) {
  return (
    record(value) &&
    uuid(value.id) &&
    typeof value.title === 'string' &&
    typeof value.status === 'string' &&
    typeof value.deadline === 'string'
  );
}
function responsePart(value: unknown): boolean {
  if (!record(value)) return false;
  switch (value.type) {
    case 'question':
      return typeof value.field === 'string' && strings(value.options);
    case 'ticket_list':
      return Array.isArray(value.tickets) && value.tickets.every(ticket);
    case 'ticket':
      return ticket(value.ticket);
    case 'articles':
      return (
        Array.isArray(value.articles) &&
        value.articles.every(
          (article) =>
            record(article) &&
            typeof article.id === 'string' &&
            typeof article.title === 'string' &&
            typeof article.content === 'string',
        )
      );
    case 'draft': {
      const draft = value.draft;
      if (
        !record(draft) ||
        !uuid(draft.id) ||
        !record(draft.payload) ||
        !record(draft.payload.impact)
      )
        return false;
      return (
        ['title', 'description', 'type', 'category', 'affected'].every(
          (key) =>
            typeof (draft.payload as Record<string, unknown>)[key] === 'string',
        ) &&
        ['stopped', 'commitmentToday', 'workaround'].every(
          (key) =>
            typeof (
              (draft.payload as Record<string, unknown>).impact as Record<
                string,
                unknown
              >
            )[key] === 'boolean',
        ) &&
        typeof draft.payload.impact.affectedScope === 'string' &&
        typeof draft.priority === 'string' &&
        ['create', 'update', 'reopen'].includes(String(draft.operation)) &&
        (draft.target_id === null || uuid(draft.target_id)) &&
        typeof draft.expires_at === 'string'
      );
    }
    default:
      return false;
  }
}
function message(value: unknown) {
  if (
    !record(value) ||
    !uuid(value.id) ||
    (value.role !== 'user' &&
      value.role !== 'assistant' &&
      value.role !== 'analyst') ||
    typeof value.content !== 'string' ||
    (value.response != null &&
      (!Array.isArray(value.response) || !value.response.every(responsePart)))
  )
    return false;
  if (
    value.trace != null &&
    (!record(value.trace) ||
      typeof value.trace.action !== 'string' ||
      typeof value.trace.reason !== 'string' ||
      typeof value.trace.model !== 'string' ||
      !strings(value.trace.ruleIds) ||
      !strings(value.trace.sourceIds))
  )
    return false;
  return true;
}
export function parseConversation(value: unknown): Conversation {
  if (
    !record(value) ||
    !uuid(value.id) ||
    (value.state !== 'agent' &&
      value.state !== 'waiting' &&
      value.state !== 'human' &&
      value.state !== 'closed') ||
    typeof value.message_count !== 'number' ||
    !Number.isInteger(value.message_count) ||
    value.message_count < 0 ||
    (value.summary != null && typeof value.summary !== 'string') ||
    (value.analyst_id != null && !uuid(value.analyst_id)) ||
    (value.owner_id !== undefined && !uuid(value.owner_id))
  )
    throw new ApiError('Os dados do atendimento não puderam ser confirmados.');
  return value as unknown as Conversation;
}
export function parseSnapshot(value: unknown): ConversationSnapshot {
  if (!record(value) || !Array.isArray(value.messages))
    throw new ApiError('O histórico não pôde ser carregado.');
  parseConversation(value.conversation);
  if (!value.messages.every(message))
    throw new ApiError('O histórico não pôde ser carregado.');
  if (
    value.messagesPage !== undefined &&
    (!record(value.messagesPage) ||
      (value.messagesPage.nextBefore !== null &&
        !uuid(value.messagesPage.nextBefore)))
  )
    throw new ApiError('A paginação do histórico não pôde ser confirmada.');
  return value as unknown as ConversationSnapshot;
}
export async function listConversations(
  token: string,
  before?: string,
  signal?: AbortSignal,
  filters: { state?: ConversationState; analystId?: string } = {},
) {
  const query = new URLSearchParams({ limit: '20' });
  if (before) query.set('before', before);
  if (filters.state) query.set('state', filters.state);
  if (filters.analystId) query.set('analystId', filters.analystId);
  const result = await requestJson(`/conversations?${query}`, token, {
    signal,
  });
  if (!Array.isArray(result))
    throw new ApiError('Não foi possível carregar suas conversas.');
  return result.map(parseConversation);
}
export async function createConversation(token: string, signal?: AbortSignal) {
  return parseConversation(
    await requestJson('/conversations', token, {
      method: 'POST',
      body: {},
      signal,
    }),
  );
}
export async function getConversation(
  token: string,
  id: string,
  before?: string,
  signal?: AbortSignal,
) {
  return parseSnapshot(
    await requestJson(
      `/conversations/${encodeURIComponent(id)}${before ? `?before=${encodeURIComponent(before)}` : ''}`,
      token,
      { signal },
    ),
  );
}
export function makeWrite(
  id: string,
  state: Conversation['state'],
  payload: { content: string } | { command: ConversationCommand },
  requestId: string,
): PendingWrite {
  const route =
    'command' in payload
      ? 'commands'
      : state === 'agent'
        ? 'messages'
        : 'human-messages';
  return {
    conversationId: id,
    path: `/conversations/${encodeURIComponent(id)}/${route}`,
    body: { requestId, ...payload },
  };
}
export async function deliverWrite(
  token: string,
  write: PendingWrite,
  signal?: AbortSignal,
): Promise<Message> {
  const message = await requestJson(write.path, token, {
    method: 'POST',
    body: write.body,
    signal,
  });
  if (
    !record(message) ||
    typeof message.id !== 'string' ||
    typeof message.content !== 'string'
  )
    throw new ApiError('Não foi possível confirmar o envio.');
  return message as unknown as Message;
}
export async function handoffConversation(
  token: string,
  id: string,
  signal?: AbortSignal,
) {
  return parseConversation(
    await requestJson(
      `/conversations/${encodeURIComponent(id)}/transitions`,
      token,
      { method: 'POST', body: { action: 'handoff' }, signal },
    ),
  );
}

export async function transitionAttendance(
  token: string,
  id: string,
  action: AnalystTransition,
  signal?: AbortSignal,
) {
  const result = parseConversation(
    await requestJson(
      `/conversations/${encodeURIComponent(id)}/transitions`,
      token,
      { method: 'POST', body: { action }, signal },
    ),
  );
  const expected = { claim: 'human', release: 'agent', close: 'closed' }[
    action
  ];
  if (result.id !== id || result.state !== expected)
    throw new ApiError(
      'Não foi possível confirmar a mudança do atendimento. Consulte o estado atual.',
    );
  return result;
}

export async function sendAnalystReply(
  token: string,
  id: string,
  body: { requestId: string; content: string },
  signal?: AbortSignal,
): Promise<Message> {
  const result = await requestJson(
    `/conversations/${encodeURIComponent(id)}/human-messages`,
    token,
    { method: 'POST', body, signal },
  );
  if (
    !record(result) ||
    !message(result) ||
    result.role !== 'analyst' ||
    result.request_id !== body.requestId ||
    result.content !== body.content
  )
    throw new ApiError('Não foi possível confirmar o envio da resposta.');
  return result as unknown as Message;
}
