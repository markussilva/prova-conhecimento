import { act, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import type { ConversationController } from './use-conversation';
jest.unstable_mockModule('@/shared/config/environment', () => ({
  assistApiUrl: '/api/v1',
}));
const { useConversation } = await import('./use-conversation');
const originalFetch = globalThis.fetch;
const transport = jest.fn<typeof fetch>();
const id = '00000000-0000-4000-8000-000000000004';
const messageId = '00000000-0000-4000-8000-000000000005';
const conversation = { id, state: 'agent', message_count: 0 };
let current: ConversationController;
let root: Root;
let container: HTMLDivElement;
function Harness() {
  const value = useConversation('test-token', true);
  useLayoutEffect(() => {
    current = value;
  }, [value]);
  return null;
}
function response(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  transport.mockReset();
  globalThis.fetch = transport;
  transport.mockImplementation(async (url, options) => {
    if (String(url).includes('/conversations?')) return response([]);
    if (String(url).endsWith('/conversations') && options?.method === 'POST')
      return response(conversation, 201);
    if (String(url).endsWith('/messages'))
      return response(
        {
          id: messageId,
          role: 'user',
          content: 'Preciso de ajuda',
          request_id: 'request',
          reply_to: null,
        },
        202,
      );
    return response({
      conversation,
      messages: [],
      messagesPage: { nextBefore: null },
    });
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<Harness />);
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
});
describe('controle do atendimento', () => {
  it('não cria conversa durante renderização ou montagem', () => {
    expect(
      transport.mock.calls.filter(([, options]) => options?.method === 'POST'),
    ).toHaveLength(0);
  });
  it('bloqueia duplo envio antes de a primeira promessa terminar', async () => {
    await act(async () => {
      await Promise.all([
        current.send({ content: 'Preciso de ajuda' }),
        current.send({ content: 'Preciso de ajuda' }),
      ]);
    });
    expect(
      transport.mock.calls.filter(([url]) => String(url).endsWith('/messages')),
    ).toHaveLength(1);
    expect(
      transport.mock.calls.filter(
        ([url, options]) =>
          String(url).endsWith('/conversations') && options?.method === 'POST',
      ),
    ).toHaveLength(1);
  });
  it('preserva UUID e conteúdo no retry de um envio sem confirmação', async () => {
    const handler = transport.getMockImplementation()!;
    let fail = true;
    transport.mockImplementation(async (url, options) => {
      if (String(url).endsWith('/messages') && fail) {
        fail = false;
        throw new TypeError('Network error');
      }
      return handler(url, options);
    });
    await act(async () => {
      await current.send({ content: 'Preciso de ajuda' });
    });
    expect(current.uncertain).toBe(true);
    await act(async () => {
      current.choose(null);
    });
    expect(current.selected).toBe(id);
    await act(async () => {
      await current.retrySend();
    });
    const writes = transport.mock.calls.filter(([url]) =>
      String(url).endsWith('/messages'),
    );
    expect(writes).toHaveLength(2);
    expect(writes[0]![1]!.body).toBe(writes[1]![1]!.body);
    expect(current.uncertain).toBe(false);
  });
});
