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
