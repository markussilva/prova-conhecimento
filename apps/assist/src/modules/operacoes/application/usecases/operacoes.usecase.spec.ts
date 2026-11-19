import 'reflect-metadata';
import { describe, expect, it, jest } from '@jest/globals';
import { ConsultarFilasUseCase } from './consultar-filas.usecase.js';
import { SolicitarReprocessamentoUseCase } from './solicitar-reprocessamento.usecase.js';
import {
  OperacoesRepository,
  QueueInspector,
} from '../../domain/operacoes.repository.js';
class Repo extends OperacoesRepository {
  stats = jest.fn<OperacoesRepository['stats']>();
  retry = jest.fn<OperacoesRepository['retry']>();
}
class Inspector extends QueueInspector {
  inspect = jest.fn<QueueInspector['inspect']>();
}
const employee = {
  sub: 'employee',
  role: 'employee' as const,
  email: 'a@nexo.example',
};
const analyst = { ...employee, sub: 'analyst', role: 'analyst' as const };
describe('operações autorizadas e independentes do broker', () => {
  it('nega funcionário antes de ler métricas ou gravar retry', async () => {
    const repo = new Repo();
    const inspector = new Inspector();
    await expect(
      new ConsultarFilasUseCase(repo, inspector).execute(employee),
    ).rejects.toThrow();
    expect(() =>
      new SolicitarReprocessamentoUseCase(repo).execute(
        employee,
        'message',
        'request',
      ),
    ).toThrow();
    expect(repo.stats).not.toHaveBeenCalled();
    expect(repo.retry).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    'retorna métricas de banco mesmo com Redis disponível=%s',
    async (available) => {
      const repo = new Repo();
      const inspector = new Inspector();
      repo.stats.mockResolvedValue({
        pending: 1,
        awaiting: 2,
        replayPending: 0,
        completed: 3,
        canceled: 4,
      });
      inspector.inspect.mockResolvedValue(
        available ? { counts: { waiting: 1 }, failed: [] } : null,
      );
      const result = await new ConsultarFilasUseCase(repo, inspector).execute(
        analyst,
      );
      expect(result.outbox.pending).toBe(1);
      expect(result.queue.available).toBe(available);
      expect(result.queue.failed).toEqual([]);
    },
  );
  it('pedido durável usa identidade autenticada e não depende de Redis', async () => {
    const repo = new Repo();
    repo.retry.mockResolvedValue({
      messageId: 'message',
      requestId: 'request',
      status: 'requested',
    });
    expect(
      await new SolicitarReprocessamentoUseCase(repo).execute(
        analyst,
        'message',
        'request',
      ),
    ).toMatchObject({ status: 'requested' });
    expect(repo.retry).toHaveBeenCalledWith('message', 'analyst', 'request');
  });
});
