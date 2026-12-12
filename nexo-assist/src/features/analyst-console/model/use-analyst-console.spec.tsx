import { act, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Conversation, Message } from '@/entities/conversation';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
jest.unstable_mockModule('@/shared/config/environment', () => ({
  assistApiUrl: '/api/v1',
}));
const { useAnalystConsole } = await import('./use-analyst-console');
const transport = jest.fn<typeof fetch>();
const originalFetch = globalThis.fetch;
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const conversation = (n: number) => ({
  id: id(n),
  state: 'waiting',
  message_count: 1,
  summary: 'VPN indisponível',
  analyst_id: null,
});

function simulate(initial: Conversation) {
  let server = initial;
  let messages: Message[] = [];
  transport.mockImplementation(async (url, options) => {
    if (String(url).includes('/conversations?')) return response([server]);
    if (options?.method === 'POST') {
      const body = JSON.parse(String(options.body));
      if (String(url).endsWith('/transitions')) {
        server = {
          ...server,
          state:
            body.action === 'claim'
              ? 'human'
              : body.action === 'release'
                ? 'agent'
                : 'closed',
          analyst_id: body.action === 'claim' ? id(99) : null,
        };
        return response(server, 201);
      }
      const saved: Message = {
        ...message(50),
        role: 'analyst',
        content: body.content,
        request_id: body.requestId,
        sender_id: id(99),
      };
      messages = [...messages, saved];
      return response(saved, 201);
    }
    return response({
      conversation: server,
      messages,
      messagesPage: { nextBefore: null },
    });
  });
  return {
    setConversation: (next: Conversation) => {
      server = next;
    },
    setMessages: (next: Message[]) => {
      messages = next;
    },
    getMessages: () => messages,
  };
}
const waiting = (): Conversation => ({ ...conversation(1), state: 'waiting' });
const mine = (): Conversation => ({
  ...waiting(),
  state: 'human',
  analyst_id: id(99),
});
const posts = () =>
  transport.mock.calls.filter(([, options]) => options?.method === 'POST');
describe('ações de atendimento do analista', () => {
  it('assume somente uma vez, atualiza atribuição e remove da fila waiting', async () => {
    simulate(waiting());
    await act(async () => {
      current.refresh();
      current.select(id(1));
    });
    expect(current.canClaim).toBe(true);
    expect(current.canReply).toBe(false);
    await act(async () =>
      Promise.all([current.transition('claim'), current.transition('claim')]),
    );
    expect(posts()).toHaveLength(1);
    expect(JSON.parse(String(posts()[0]![1]?.body))).toEqual({
      action: 'claim',
    });
    expect(current.canReply).toBe(true);
    expect(current.snapshot?.conversation.analyst_id).toBe(id(99));
    expect(current.conversations).toHaveLength(0);
  });
  it.each(['release', 'close'] as const)(
    'executa %s confirmado pelo servidor e bloqueia novas respostas',
    async (action) => {
      simulate(mine());
      await act(async () => current.select(id(1)));
      await act(async () => current.transition(action));
      expect(current.snapshot?.conversation.state).toBe(
        action === 'release' ? 'agent' : 'closed',
      );
      expect(current.canReply).toBe(false);
      await act(async () => {
        current.setInput('Não enviar');
      });
      await act(async () => current.sendReply());
      expect(posts()).toHaveLength(1);
    },
  );
  it.each(['waiting', 'agent', 'closed', 'other'] as const)(
    'impede resposta fora da própria atribuição: %s',
    async (state) => {
      simulate({
        ...waiting(),
        state: state === 'other' ? 'human' : state,
        analyst_id: state === 'other' ? id(98) : null,
      });
      await act(async () => current.select(id(1)));
      await act(async () => current.setInput('Resposta'));
      await act(async () => current.sendReply());
      expect(posts()).toHaveLength(0);
      if (state === 'other') {
        await act(async () => current.transition('close'));
        expect(posts()).toHaveLength(0);
      }
    },
  );
  it('envia resposta humana com UUID e confirma sem duplicar no histórico', async () => {
    simulate(mine());
    await act(async () => current.select(id(1)));
    await act(async () => current.setInput('  Vamos conferir a VPN.  '));
    await act(async () =>
      Promise.all([current.sendReply(), current.sendReply()]),
    );
    const writes = posts();
    expect(writes).toHaveLength(1);
    expect(String(writes[0]![0])).toContain('/human-messages');
    const body = JSON.parse(String(writes[0]![1]?.body));
    expect(body).toEqual({
      content: 'Vamos conferir a VPN.',
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(current.input).toBe('');
    expect(current.snapshot?.messages).toHaveLength(1);
    expect(current.notice).toBe('Resposta enviada.');
  });
  it('preserva requestId/conteúdo no retry e bloqueia seleção, filtros e transições durante incerteza', async () => {
    simulate(mine());
    await act(async () => current.select(id(1)));
    await act(async () => current.setInput('Resposta estável'));
    const handler = transport.getMockImplementation()!;
    let fail = true;
    transport.mockImplementation(async (url, options) => {
      if (options?.method === 'POST' && fail) {
        fail = false;
        throw new TypeError('connection lost');
      }
      return handler(url, options);
    });
    await act(async () => current.sendReply());
    expect(current.locked).toBe(true);
    await act(async () => {
      current.select(id(2));
      current.changeFilters({ state: '', assignment: 'all' });
    });
    await act(async () => current.transition('close'));
    expect(current.selected).toBe(id(1));
    expect(current.filters.state).toBe('waiting');
    await act(async () => current.retryReply());
    expect(posts()).toHaveLength(2);
    expect(posts()[0]![1]?.body).toBe(posts()[1]![1]?.body);
    expect(current.locked).toBe(false);
  });
  it('reconhece resposta já persistida após perda de confirmação sem repetir POST', async () => {
    simulate(mine());
    await act(async () => current.select(id(1)));
    await act(async () => current.setInput('Resposta persistida'));
    const handler = transport.getMockImplementation()!;
    transport.mockImplementation(async (url, options) => {
      const result = await handler(url, options);
      if (options?.method === 'POST') throw new TypeError('response lost');
      return result;
    });
    await act(async () => current.sendReply());
    await act(async () => current.retryReply());
    expect(posts()).toHaveLength(1);
    expect(current.uncertain).toBeNull();
    expect(current.notice).toBe('Resposta confirmada no histórico.');
  });
  it('não repete transição incerta; verifica estado por GET', async () => {
    simulate(waiting());
    await act(async () => current.select(id(1)));
    const handler = transport.getMockImplementation()!;
    transport.mockImplementation(async (url, options) => {
      const result = await handler(url, options);
      if (options?.method === 'POST') throw new TypeError('response lost');
      return result;
    });
    await act(async () => current.transition('claim'));
    expect(current.locked).toBe(true);
    await act(async () => current.verifyPending());
    expect(posts()).toHaveLength(1);
    expect(current.canReply).toBe(true);
    expect(current.uncertain).toBeNull();
  });
  it.each([403, 409])(
    'recarrega estado após conflito/perda de atribuição HTTP %s',
    async (status) => {
      const server = simulate(waiting());
      await act(async () => current.select(id(1)));
      const handler = transport.getMockImplementation()!;
      transport.mockImplementation(async (url, options) => {
        if (options?.method === 'POST') {
          server.setConversation({ ...mine(), analyst_id: id(98) });
          return response({ message: 'INVALID_TRANSITION' }, status);
        }
        return handler(url, options);
      });
      await act(async () => current.transition('claim'));
      expect(current.canClaim).toBe(false);
      expect(current.canReply).toBe(false);
      expect(current.actionError).not.toBeNull();
      expect(current.uncertain).toBeNull();
    },
  );
  it('não perde sucesso de envio quando somente o GET posterior falha', async () => {
    simulate(mine());
    await act(async () => current.select(id(1)));
    await act(async () => current.setInput('Resposta aceita'));
    const handler = transport.getMockImplementation()!;
    transport.mockImplementation(async (url, options) =>
      options?.method === 'POST' ? handler(url, options) : response({}, 503),
    );
    await act(async () => current.sendReply());
    expect(current.input).toBe('');
    expect(current.notice).toBe('Resposta enviada.');
    expect(current.detailError).not.toBeNull();
    expect(current.uncertain).toBeNull();
    await act(async () => current.sendReply());
    expect(posts()).toHaveLength(1);
  });
  it('trata resposta HTTP inválida como incerta e exige nova sessão no 401', async () => {
    simulate(mine());
    await act(async () => current.select(id(1)));
    await act(async () => current.setInput('Resposta'));
    transport.mockResolvedValueOnce(
      response({ id: id(20), role: 'user', content: 'Incorreto' }, 201),
    );
    await act(async () => current.sendReply());
    expect(current.uncertain?.kind).toBe('reply');
    await act(async () => current.stopRetry());
    await act(async () => current.setInput('Outra resposta'));
    transport.mockResolvedValueOnce(response({}, 401));
    await act(async () => current.sendReply());
    expect(current.actionError?.unauthorized).toBe(true);
    await act(async () => current.sendReply());
    expect(posts()).toHaveLength(2);
  });
});
const message = (n: number) => ({
  id: id(n),
  role: 'user',
  content: 'VPN não conecta',
  request_id: null,
  reply_to: null,
});
const response = (data: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  }) as Response;
let current: ReturnType<typeof useAnalystConsole>;
let root: Root;
let container: HTMLDivElement;
function Harness() {
  const value = useAnalystConsole('test-token', id(99));
  useLayoutEffect(() => {
    current = value;
  }, [value]);
  return null;
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  transport.mockReset();
  globalThis.fetch = transport;
  transport.mockImplementation(async (url) =>
    String(url).includes('/conversations?')
      ? response([])
      : response({
          conversation: conversation(1),
          messages: [message(10)],
          messagesPage: { nextBefore: id(10) },
        }),
  );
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
describe('console de consulta do analista', () => {
  it('abre em waiting com Bearer e não executa mutações', () => {
    expect(String(transport.mock.calls[0]![0])).toBe(
      '/api/v1/conversations?limit=20&state=waiting',
    );
    expect(transport.mock.calls[0]![1]?.headers).toEqual({
      Authorization: 'Bearer test-token',
    });
    expect(
      transport.mock.calls.every(([, options]) => options?.method === 'GET'),
    ).toBe(true);
  });
  it('combina filtros no servidor, reinicia cursor e limpa a seleção', async () => {
    await act(async () => current.select(id(1)));
    await act(async () =>
      current.changeFilters({ state: 'human', assignment: 'mine' }),
    );
    expect(current.selected).toBeUndefined();
    expect(current.snapshot).toBeNull();
    const url = new URL(
      String(transport.mock.calls.at(-1)![0]),
      'http://localhost',
    );
    expect(url.searchParams.get('state')).toBe('human');
    expect(url.searchParams.get('analystId')).toBe(id(99));
    expect(url.searchParams.has('before')).toBe(false);
  });
  it('preserva filtros no cursor e elimina duplicações entre páginas', async () => {
    transport.mockResolvedValueOnce(
      response(Array.from({ length: 20 }, (_, n) => conversation(n + 1))),
    );
    await act(async () => current.refresh());
    expect(current.hasMore).toBe(true);
    transport.mockResolvedValueOnce(
      response([conversation(20), conversation(21)]),
    );
    await act(async () => current.loadMore());
    expect(current.conversations).toHaveLength(21);
    expect(current.hasMore).toBe(false);
    const url = new URL(
      String(transport.mock.calls.at(-1)![0]),
      'http://localhost',
    );
    expect(url.searchParams.get('before')).toBe(id(20));
    expect(url.searchParams.get('state')).toBe('waiting');
  });
  it('descarta resposta tardia da fila após mudar os filtros', async () => {
    let resolve!: (value: Response) => void;
    transport.mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    await act(async () => current.refresh());
    transport.mockResolvedValueOnce(response([conversation(2)]));
    await act(async () =>
      current.changeFilters({ state: 'human', assignment: 'all' }),
    );
    await act(async () => resolve(response([conversation(1)])));
    expect(current.conversations.map((item) => item.id)).toEqual([id(2)]);
  });
  it('carrega mensagens antigas sem duplicar o histórico recente', async () => {
    await act(async () => current.select(id(1)));
    transport.mockResolvedValueOnce(
      response({
        conversation: conversation(1),
        messages: [message(9), message(10)],
        messagesPage: { nextBefore: null },
      }),
    );
    await act(async () => current.loadOlder());
    expect(current.snapshot?.messages.map((item) => item.id)).toEqual([
      id(9),
      id(10),
    ]);
    expect(String(transport.mock.calls.at(-1)![0])).toContain(
      `before=${id(10)}`,
    );
  });
  it('mantém a página já carregada quando a paginação falha e permite retry', async () => {
    transport.mockResolvedValueOnce(
      response(Array.from({ length: 20 }, (_, n) => conversation(n + 1))),
    );
    await act(async () => current.refresh());
    transport.mockResolvedValueOnce(response({}, 503));
    await act(async () => current.loadMore());
    expect(current.listError).not.toBeNull();
    expect(current.conversations).toHaveLength(20);
    transport.mockResolvedValueOnce(response([conversation(21)]));
    await act(async () => current.retryList());
    expect(current.conversations).toHaveLength(21);
    expect(current.listError).toBeNull();
  });
  it('identifica sessão expirada e recusa dados de resumo inválidos', async () => {
    transport.mockResolvedValueOnce(response({}, 401));
    await act(async () => current.refresh());
    expect(current.listError?.unauthorized).toBe(true);
    transport.mockResolvedValueOnce(
      response([{ ...conversation(1), summary: {} }]),
    );
    await act(async () => current.retryList());
    expect(current.listError?.unauthorized).toBe(false);
    expect(current.conversations).toHaveLength(0);
  });
});
