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
import { ProfilePage } from './ProfilePage';
import type { ProfileState } from '@/entities/session';
let root: Root;
let container: HTMLDivElement;
const retry = jest.fn();
const signOut = jest.fn();
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  retry.mockReset();
  signOut.mockReset();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
async function render(state: ProfileState) {
  await act(async () =>
    root.render(
      <ProfilePage state={state} onRetry={retry} onSignOut={signOut} />,
    ),
  );
}
describe('perfil somente leitura', () => {
  it.each(['employee', 'analyst'] as const)(
    'apresenta o perfil %s sem campos editáveis ou identificadores internos',
    async (role) => {
      await render({
        status: 'ready',
        profile: {
          id: 'private-id',
          name: 'Nome confirmado',
          email: 'conta@nexo.example',
          role,
        },
      });
      expect(container.textContent).toContain('Nome confirmado');
      expect(container.textContent).toContain('conta@nexo.example');
      expect(container.textContent).toContain(
        role === 'employee' ? 'Funcionário' : 'Analista',
      );
      expect(container.textContent).not.toContain('private-id');
      expect(
        container.querySelector(
          'input,textarea,select,[contenteditable="true"]',
        ),
      ).toBeNull();
      expect(container.textContent).toContain(
        role === 'employee' ? 'Login de demonstração' : 'Token de analista',
      );
      const reset = [...container.querySelectorAll('button')].find((button) =>
        button.textContent?.includes('Redefinir senha'),
      );
      if (role === 'employee') expect(reset?.disabled).toBe(true);
      else expect(reset).toBeUndefined();
      await act(async () =>
        [...container.querySelectorAll('button')]
          .find((button) => button.textContent === 'Atualizar perfil')!
          .click(),
      );
      expect(retry).toHaveBeenCalledTimes(1);
      expect(signOut).not.toHaveBeenCalled();
    },
  );
  it('apresenta carregamento sem dados de um perfil anterior', async () => {
    await render({ status: 'loading' });
    expect(container.querySelector('main')?.getAttribute('aria-busy')).toBe(
      'true',
    );
    expect(container.querySelector('[role="status"]')?.textContent).toContain(
      'Carregando',
    );
    expect(container.querySelector('dl')).toBeNull();
  });
  it('direciona foco ao erro recuperável e oferece retry', async () => {
    await render({
      status: 'error',
      message: 'Conexão indisponível.',
      unauthorized: false,
    });
    expect(document.activeElement).toBe(
      container.querySelector('[role="alert"]'),
    );
    await act(async () => container.querySelector('button')!.click());
    expect(retry).toHaveBeenCalledTimes(1);
    expect(signOut).not.toHaveBeenCalled();
  });
  it('sessão expirada oferece novo login sem retry do token inválido', async () => {
    await render({
      status: 'error',
      message: 'Entre novamente.',
      unauthorized: true,
    });
    expect(container.textContent).toContain('Sua sessão expirou');
    expect(container.querySelector('dl')).toBeNull();
    await act(async () => container.querySelector('button')!.click());
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
  });
});
