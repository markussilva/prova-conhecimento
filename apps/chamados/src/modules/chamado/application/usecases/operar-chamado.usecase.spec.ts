import 'reflect-metadata';
import { describe, expect, it, jest } from '@jest/globals';
import { OperarChamadoUseCase } from './operar-chamado.usecase.js';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
class Repo extends ChamadoRepository {
  operate = jest.fn<ChamadoRepository['operate']>();
  history = jest.fn<ChamadoRepository['history']>();
  list = jest.fn<ChamadoRepository['list']>();
  prepare = jest.fn<ChamadoRepository['prepare']>();
  confirm = jest.fn<ChamadoRepository['confirm']>();
}
const principal = {
  sub: 'owner',
  role: 'employee' as const,
  email: 'delegated@nexo.example',
};
const action = {
  requestId: 'request',
  expectedVersion: 1,
  kind: 'comment' as const,
  note: 'Resposta do suporte',
};
describe('delegação de ação humana no legado', () => {
  it('nega sessão sem escopo ou escopo de outro ticket', () => {
    const repo = new Repo();
    const usecase = new OperarChamadoUseCase(repo);
    expect(() => usecase.execute(principal, 't1', action)).toThrow();
    expect(() =>
      usecase.execute(
        {
          ...principal,
          attendance: { conversationId: 'c1', analystId: 'a1', ticketId: 't2' },
        },
        't1',
        action,
      ),
    ).toThrow();
    expect(() =>
      usecase.execute(
        {
          ...principal,
          role: 'analyst',
          attendance: { conversationId: 'c1', analystId: 'a1', ticketId: 't1' },
        },
        't1',
        action,
      ),
    ).toThrow();
    expect(repo.operate).not.toHaveBeenCalled();
  });
  it('preserva dono e atribuição assinados, sem identidade recebida do corpo', async () => {
    const repo = new Repo();
    const scope = { conversationId: 'c1', analystId: 'a1', ticketId: 't1' };
    repo.operate.mockResolvedValue({
      actionId: 'op',
      ticketId: 't1',
      status: 'open',
      version: 2,
      deadline: '2099-01-01T00:00:00Z',
    });
    expect(
      await new OperarChamadoUseCase(repo).execute(
        { ...principal, attendance: scope },
        't1',
        action,
      ),
    ).toMatchObject({ version: 2 });
    expect(repo.operate).toHaveBeenCalledWith('owner', 't1', scope, action);
  });
});
