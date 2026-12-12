import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { SessionContext } from '@/entities/session/model/session-context';
jest.unstable_mockModule('@/shared/config/environment', () => ({
  assistApiUrl: '/api/v1',
}));
const { AnalystAccess } = await import('./AnalystAccess');
const transport = jest.fn<typeof fetch>();
const signIn = jest.fn();
const originalFetch = globalThis.fetch;
let root: Root;
let container: HTMLDivElement;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  globalThis.fetch = transport;
  transport.mockReset();
  signIn.mockReset();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <SessionContext.Provider
        value={{ session: null, signIn, signOut: () => undefined }}
      >
        <AnalystAccess />
      </SessionContext.Provider>,
    ),
  );
  const input = container.querySelector('input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, 'test-token');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
});
describe('acesso local de analista', () => {
  it.each(['employee', 'analyst'] as const)(
    'valida papel %s no servidor antes de abrir sessão',
    async (role) => {
      transport.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          id: 'analyst-id',
          email: 'suporte@nexo.example',
          name: 'Suporte',
          role,
        }),
      } as Response);
      await act(async () =>
        container
          .querySelector('form')!
          .dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
          ),
      );
      expect(transport.mock.calls[0]![0]).toBe('/api/v1/auth/me');
      expect(transport.mock.calls[0]![1]?.headers).toEqual({
        Authorization: 'Bearer test-token',
      });
      if (role === 'analyst')
        expect(signIn).toHaveBeenCalledWith({
          accessToken: 'test-token',
          email: 'suporte@nexo.example',
        });
      else {
        expect(signIn).not.toHaveBeenCalled();
        expect(container.querySelector('[role="alert"]')).not.toBeNull();
      }
      expect(container.querySelector('input')?.type).toBe('password');
    },
  );
  it('recusa token expirado sem criar sessão', async () => {
    transport.mockResolvedValue({ ok: false, status: 401 } as Response);
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(
          new Event('submit', { bubbles: true, cancelable: true }),
        ),
    );
    expect(signIn).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'sessão',
    );
  });
});
