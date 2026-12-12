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
const { useProfile } = await import('./use-profile');
const originalFetch = globalThis.fetch;
const transport = jest.fn<typeof fetch>();
const profile = {
  id: 'demo',
  name: 'Markus Silva',
  email: 'markus@nexo.example',
  role: 'employee',
};
const response = (data: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  }) as Response;
let current: ReturnType<typeof useProfile>;
let container: HTMLDivElement;
let root: Root;
function Harness({
  token = 'token-a',
  active = false,
}: {
  token?: string;
  active?: boolean;
}) {
  const value = useProfile(token, active);
  useLayoutEffect(() => {
    current = value;
  }, [value]);
  return null;
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  globalThis.fetch = transport;
  transport.mockReset();
  transport.mockResolvedValue(response(profile));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
  jest.useRealTimers();
});
async function mount(active = false) {
  await act(async () => root.render(<Harness active={active} />));
}
describe('revalidação do perfil', () => {
  it('revalida explicitamente preservando identidade por papel durante loading', async () => {
    await mount();
    let resolve!: (value: Response) => void;
    transport.mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    await act(async () => current.retry());
    expect(current.state.status).toBe('loading');
    expect(current.identity?.role).toBe('employee');
    await act(async () => resolve(response(profile)));
    expect(current.state.status).toBe('ready');
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it('permite retry de erro transitório sem perder a identidade da sessão', async () => {
    await mount();
    transport.mockResolvedValueOnce(response({}, 503));
    await act(async () => current.retry());
    expect(current.state).toMatchObject({
      status: 'error',
      unauthorized: false,
    });
    expect(current.identity?.name).toBe(profile.name);
    await act(async () => current.retry());
    expect(current.state.status).toBe('ready');
  });
  it('remove identidade após 401 e não repete a consulta ao retomar foco', async () => {
    await mount(true);
    transport.mockResolvedValueOnce(response({}, 401));
    await act(async () => current.retry());
    expect(current.state).toMatchObject({
      status: 'error',
      unauthorized: true,
    });
    expect(current.identity).toBeUndefined();
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it('só revalida ao retomar foco quando a página de perfil está ativa', async () => {
    await mount();
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(transport).toHaveBeenCalledTimes(1);
    await act(async () => root.render(<Harness active />));
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(transport).toHaveBeenCalledTimes(2);
    expect(current.state.status).toBe('ready');
  });
  it('cancela request antigo e descarta resultado tardio ao trocar de token', async () => {
    let resolve!: (value: Response) => void;
    transport.mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    await mount();
    const signal = transport.mock.calls[0]![1]!.signal as AbortSignal;
    transport.mockResolvedValueOnce(
      response({ ...profile, id: 'other', name: 'Suporte', role: 'analyst' }),
    );
    await act(async () => root.render(<Harness token="token-b" />));
    expect(signal.aborted).toBe(true);
    await act(async () => resolve(response(profile)));
    expect(current.identity?.role).toBe('analyst');
    expect(current.identity?.name).toBe('Suporte');
  });
  it('aplica timeout de 10s e permite recuperação explícita', async () => {
    jest.useFakeTimers();
    transport.mockImplementationOnce(
      async (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    await mount();
    await act(async () => {
      jest.advanceTimersByTime(10000);
    });
    expect(current.state).toMatchObject({
      status: 'error',
      unauthorized: false,
      message: expect.stringContaining('demorou'),
    });
    await act(async () => current.retry());
    expect(current.state.status).toBe('ready');
  });
  it('cancela a consulta ao desmontar e ignora resposta posterior', async () => {
    let resolve!: (value: Response) => void;
    transport.mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    await mount();
    const signal = transport.mock.calls[0]![1]!.signal as AbortSignal;
    await act(async () => root.render(null));
    expect(signal.aborted).toBe(true);
    await act(async () => resolve(response(profile)));
    expect(current.state.status).toBe('loading');
  });
});
