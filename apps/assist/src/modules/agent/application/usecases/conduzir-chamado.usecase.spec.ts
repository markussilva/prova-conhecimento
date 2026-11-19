import 'reflect-metadata';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ConduzirChamadoUseCase } from './conduzir-chamado.usecase.js';
import { ChamadosGateway } from '../../domain/chamados.gateway.js';
import { problemKey, type TicketDraft, type DraftPreview } from '@nexo/shared';
class Gateway extends ChamadosGateway {
  operate = jest.fn<ChamadosGateway['operate']>();
  articles = jest.fn<ChamadosGateway['articles']>();
  tickets = jest.fn<ChamadosGateway['tickets']>();
  prepare = jest.fn<ChamadosGateway['prepare']>();
  confirm = jest.fn<ChamadosGateway['confirm']>();
}
const principal = {
  sub: 'owner',
  email: 'fake@nexo.example',
  role: 'employee' as const,
};
const fields: TicketDraft = {
  title: 'Falha na VPN',
  description: 'A VPN falha ao conectar na rede.',
  type: 'INC',
  category: 'Rede e VPN',
  affected: 'Ana',
  problemKey: 'vpn',
  impact: {
    affectedScope: 'person',
    stopped: false,
    commitmentToday: false,
    workaround: true,
  },
};
const ticket = {
  id: 'ticket1',
  draft: fields,
  status: 'open',
  deadline: '2099-01-01T00:00:00Z',
};
const preview: DraftPreview = {
  id: '00000000-0000-4000-8000-000000000001',
  payload: fields,
  priority: 'medium',
  operation: 'create',
  target_id: null,
  expires_at: '2099-01-01T00:00:00Z',
};
describe('jornada de rascunho confirmado', () => {
  let gateway: Gateway;
  let flow: ConduzirChamadoUseCase;
  beforeEach(() => {
    gateway = new Gateway();
    gateway.tickets.mockResolvedValue([]);
    gateway.prepare.mockResolvedValue(preview);
    flow = new ConduzirChamadoUseCase(gateway);
  });
  it('coleta faltantes e mantém contexto sem confirmar', async () => {
    const result = await flow.execute(principal, {}, 'create_ticket', {
      title: fields.title,
    });
    expect(result.action).toBe('collect_ticket_fields');
    expect(result.response[0]?.type).toBe('question');
    expect(gateway.prepare).not.toHaveBeenCalled();
    expect(gateway.confirm).not.toHaveBeenCalled();
  });
  it('prepara dados completos e retorna o draft real para confirmação', async () => {
    const result = await flow.execute(principal, {}, 'create_ticket', fields);
    expect(result.context.pendingDraft).toEqual(preview);
    expect(result.action).toBe('prepare_draft');
    expect(gateway.confirm).not.toHaveBeenCalled();
  });
  it('crítico encaminha antes de depender do legado', async () => {
    const result = await flow.execute(principal, {}, 'create_ticket', {
      impact: { affectedScope: 'team', stopped: true },
    });
    expect(result.handoff).toBe(true);
    expect(gateway.tickets).not.toHaveBeenCalled();
  });
  it('update pede seleção e nunca aceita ID de outro proprietário', async () => {
    gateway.tickets.mockResolvedValue([ticket]);
    expect(
      (await flow.execute(principal, {}, 'update_ticket', {})).action,
    ).toBe('select_ticket');
    const foreign = await flow.execute(
      principal,
      {},
      'update_ticket',
      {},
      'other',
    );
    expect(foreign.action).toBe('select_ticket');
    expect(gateway.prepare).not.toHaveBeenCalled();
  });
  it('seleção sem complemento faz uma pergunta e não prepara update vazio', async () => {
    gateway.tickets.mockResolvedValue([ticket]);
    const result = await flow.execute(
      principal,
      {},
      'update_ticket',
      {},
      ticket.id,
    );
    expect(result.action).toBe('collect_ticket_fields');
    expect(result.context.selectedTicketId).toBe(ticket.id);
  });
  it('complementa descrição preservando chave e fatos anteriores', async () => {
    gateway.tickets.mockResolvedValue([ticket]);
    await flow.execute(
      principal,
      { selectedTicketId: ticket.id },
      'update_ticket',
      { description: 'Também falha em outra conexão.' },
    );
    expect(gateway.prepare.mock.calls[0]?.[1].description).toContain(
      fields.description,
    );
    expect(gateway.prepare.mock.calls[0]?.[1].problemKey).toBe('vpn');
  });
  it('seleção crítica previamente persistida também encaminha', async () => {
    gateway.tickets.mockResolvedValue([
      {
        ...ticket,
        draft: {
          ...fields,
          impact: { ...fields.impact, affectedScope: 'company', stopped: true },
        },
      },
    ]);
    expect(
      (
        await flow.execute(
          principal,
          { selectedTicketId: ticket.id },
          'update_ticket',
          { description: 'Toda a empresa continua sem acesso.' },
        )
      ).handoff,
    ).toBe(true);
  });
  it('duplicado por chave normalizada pede seleção explícita', async () => {
    gateway.tickets.mockResolvedValue([
      {
        ...ticket,
        draft: {
          ...fields,
          problemKey: problemKey(fields.title, fields.category),
        },
      },
    ]);
    expect(
      (await flow.execute(principal, {}, 'create_ticket', fields)).action,
    ).toBe('select_ticket');
    expect(gateway.prepare).not.toHaveBeenCalled();
  });
  it('título/categoria normalizados também identificam chave legada', async () => {
    gateway.tickets.mockResolvedValue([ticket]);
    expect(
      (await flow.execute(principal, {}, 'create_ticket', fields)).action,
    ).toBe('select_ticket');
  });
  it('não trunca complemento longo nem finge sucesso de prepare', async () => {
    gateway.tickets.mockResolvedValue([ticket]);
    const result = await flow.execute(
      principal,
      { selectedTicketId: ticket.id },
      'update_ticket',
      { description: 'x'.repeat(5000) },
    );
    expect(result.action).toBe('collect_ticket_fields');
    expect(gateway.prepare).not.toHaveBeenCalled();
  });
  it('resolvido antigo informa criação em vez de reabertura', async () => {
    gateway.tickets.mockResolvedValue([{ ...ticket, status: 'resolved' }]);
    const result = await flow.execute(
      principal,
      { selectedTicketId: ticket.id },
      'update_ticket',
      { description: 'O mesmo problema voltou hoje.' },
    );
    expect(result.content).toContain('fora da janela');
  });
});
