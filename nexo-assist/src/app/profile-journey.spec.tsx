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
jest.unstable_mockModule('@/shared/config/environment', () => ({
  assistApiUrl: '/api/v1',
}));
const { App } = await import('./App');
const originalFetch = globalThis.fetch;
const transport = jest.fn<typeof fetch>();
const profile = {
  id: '00000000-0000-4000-8000-000000000010',
  name: 'Conta confirmada',
  email: 'conta@nexo.example',
  role: 'employee',
};
const response = (data: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  }) as Response;
let container: HTMLDivElement;
let root: Root;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  globalThis.fetch = transport;
  transport.mockReset();
  transport.mockImplementation(async (url) =>
    String(url).endsWith('/auth/login')
      ? response({ accessToken: 'test-token' }, 201)
      : String(url).endsWith('/auth/me')
        ? response(profile)
        : response([]),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<App />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
});
async function fill(selector: string, value: string) {
  const input = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    selector,
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function click(label: string) {
  await act(async () =>
    [...container.querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === label)!
      .click(),
  );
}
async function submit(selector: string) {
  await act(async () =>
    container
      .querySelector(selector)!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  );
}
async function login(role: 'employee' | 'analyst' = 'employee') {
  const original = transport.getMockImplementation()!;
  transport.mockImplementation(async (url, options) =>
    String(url).endsWith('/auth/me')
      ? response({ ...profile, role })
      : original(url, options),
  );
  if (role === 'employee') {
    await fill('#email', profile.email);
    await fill('#password', 'demo');
    await submit('form');
  } else {
    await fill('#analyst-token', 'test-token');
    await submit('form[aria-label="Acesso de analista"]');
  }
}
const profileCalls = () =>
  transport.mock.calls.filter(([url]) => String(url).endsWith('/auth/me'))
    .length;
describe('aceite do perfil na aplicação', () => {
  it.each(['employee', 'analyst'] as const)(
    'revalida ao abrir perfil e retorna à jornada correta de %s',
    async (role) => {
      await login(role);
      const initial = profileCalls();
      await click('Meu perfil');
      expect(profileCalls()).toBe(initial + 1);
      expect(container.querySelector('main')?.textContent).toContain(
        role === 'employee' ? 'Funcionário' : 'Analista',
      );
      expect(container.querySelector('main input,main textarea')).toBeNull();
      await click(role === 'employee' ? 'Atendimento' : 'Console do analista');
      expect(container.querySelector('main')?.id).toBe('attendance-content');
      expect(
        transport.mock.calls.filter(
          ([url, options]) =>
            options?.method === 'POST' && !String(url).endsWith('/auth/login'),
        ),
      ).toHaveLength(0);
    },
  );
  it('preserva rascunho do chat durante falha de revalidação e volta ao atendimento', async () => {
    await login();
    await fill('#chat-message', 'Rascunho que ainda não foi enviado');
    transport.mockResolvedValueOnce(response({}, 503));
    await click('Meu perfil');
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    await click('Atendimento');
    expect(
      container.querySelector<HTMLTextAreaElement>('#chat-message')?.value,
    ).toBe('Rascunho que ainda não foi enviado');
    await click('Meu perfil');
    expect(container.querySelector('main')?.textContent).toContain(
      profile.name,
    );
    await click('Atendimento');
    expect(
      container.querySelector<HTMLTextAreaElement>('#chat-message')?.value,
    ).toBe('Rascunho que ainda não foi enviado');
  });
  it.each(['employee', 'analyst'] as const)(
    '401 no perfil de %s bloqueia navegação e retorna ao login',
    async (role) => {
      await login(role);
      transport.mockResolvedValueOnce(response({}, 401));
      await click('Meu perfil');
      expect(container.querySelector('main')?.textContent).toContain(
        'Sua sessão expirou',
      );
      expect(container.querySelector('main dl')).toBeNull();
      expect(
        [...container.querySelectorAll<HTMLButtonElement>('nav button')].every(
          (button) => button.disabled,
        ),
      ).toBe(true);
      await click('Voltar ao login');
      expect(
        container.querySelector('form[aria-label="Entrar no Nexo Assist"]'),
      ).not.toBeNull();
      expect(container.querySelector('.employee-sidebar')).toBeNull();
    },
  );
});
