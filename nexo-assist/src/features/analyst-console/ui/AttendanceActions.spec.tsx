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
import { AttendanceActions } from './AttendanceActions';
import type { useAnalystConsole } from '../model/use-analyst-console';
type Controller = ReturnType<typeof useAnalystConsole>;
let root: Root;
let container: HTMLDivElement;
let controller: Controller;
const transition = jest.fn<(action: string) => Promise<void>>();
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  transition.mockReset();
  transition.mockResolvedValue(undefined);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  controller = {
    locked: false,
    detailLoading: false,
    detailError: null,
    busy: false,
    uncertain: null,
    actionError: null,
    notice: '',
    canReply: true,
    canClaim: false,
    canRelease: true,
    canClose: true,
    input: '',
    transition,
    setInput: () => undefined,
    sendReply: async () => undefined,
  } as unknown as Controller;
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
async function render() {
  await act(async () =>
    root.render(<AttendanceActions console={controller} />),
  );
}
async function click(text: string) {
  const button = [...container.querySelectorAll('button')].find(
    (element) => element.textContent === text,
  )!;
  await act(async () => button.click());
}
describe('controles do atendimento', () => {
  it.each([
    ['Encerrar conversa', 'Confirmar encerramento', 'close'],
    ['Devolver ao assistente', 'Confirmar devolução', 'release'],
  ])(
    'exige confirmação para %s e permite cancelar',
    async (label, confirmation, action) => {
      await render();
      expect(document.activeElement).toBe(container.querySelector('textarea'));
      await click(label!);
      expect(transition).not.toHaveBeenCalled();
      expect(document.activeElement?.getAttribute('aria-label')).toBe(
        confirmation,
      );
      await click('Cancelar');
      expect(transition).not.toHaveBeenCalled();
      await click(label!);
      await click(confirmation!);
      expect(transition).toHaveBeenCalledTimes(1);
      expect(transition).toHaveBeenCalledWith(action);
    },
  );
  it('não oferece ações de outro analista e mantém a consulta de histórico', async () => {
    controller = {
      ...controller,
      canReply: false,
      canRelease: false,
      canClose: false,
      snapshot: {
        conversation: {
          id: 'conversation',
          state: 'human',
          analyst_id: 'other',
          message_count: 1,
        },
        messages: [],
      },
    };
    await render();
    expect(container.querySelector('textarea')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(container.textContent).toContain('atribuída a outro analista');
  });
});
