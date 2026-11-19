import { describe, expect, it } from '@jest/globals';
import { calculateDeadline, canReopen, isOverdue } from './sla.policy.js';
const date = (s: string) => new Date(s);
describe('SLA no calendário local America/Cuiaba', () => {
  it('crítica usa hora corrida no fim de semana', () =>
    expect(
      calculateDeadline(date('2026-10-24T23:30:00Z'), 'critical').toISOString(),
    ).toBe('2026-10-25T00:30:00.000Z'));
  it('alta atravessa fim de semana', () =>
    expect(
      calculateDeadline(date('2026-10-23T21:00:00Z'), 'high').toISOString(),
    ).toBe('2026-10-26T15:00:00.000Z'));
  it('antes da abertura começa às 8h locais', () =>
    expect(
      calculateDeadline(date('2026-10-26T10:00:00Z'), 'high').toISOString(),
    ).toBe('2026-10-26T16:00:00.000Z'));
  it('após fechamento começa no próximo dia útil', () =>
    expect(
      calculateDeadline(date('2026-10-26T23:00:00Z'), 'high').toISOString(),
    ).toBe('2026-10-27T16:00:00.000Z'));
  it('três dias úteis correspondem a 30h de atendimento', () =>
    expect(
      calculateDeadline(date('2026-10-26T12:00:00Z'), 'medium').toISOString(),
    ).toBe('2026-10-28T22:00:00.000Z'));
  it('cinco dias úteis correspondem a 50h de atendimento', () =>
    expect(
      calculateDeadline(date('2026-10-26T12:00:00Z'), 'low').toISOString(),
    ).toBe('2026-10-30T22:00:00.000Z'));
  it('preserva minutos e segundos', () =>
    expect(
      calculateDeadline(date('2026-10-26T12:15:30Z'), 'high').toISOString(),
    ).toBe('2026-10-26T16:15:30.000Z'));
  it('rejeita data inválida', () =>
    expect(() => calculateDeadline(date('invalid'), 'low')).toThrow());
});
describe('vencimento e reabertura', () => {
  const deadline = date('2026-10-26T15:00:00Z');
  it('vencido apenas depois do limite', () => {
    expect(isOverdue(deadline, deadline, false)).toBe(false);
    expect(isOverdue(deadline, date('2026-10-26T15:00:01Z'), false)).toBe(true);
    expect(isOverdue(deadline, date('2026-10-26T14:00:00Z'), false)).toBe(
      false,
    );
  });
  it('resolvido não está vencido', () =>
    expect(isOverdue(deadline, date('2026-10-27T15:00:00Z'), true)).toBe(
      false,
    ));
  it('permite até 7 dias inclusive e rejeita futuro', () => {
    expect(canReopen(deadline, date('2026-11-02T15:00:00Z'))).toBe(true);
    expect(canReopen(deadline, date('2026-11-02T15:00:01Z'))).toBe(false);
    expect(canReopen(deadline, date('2026-10-26T14:59:59Z'))).toBe(false);
  });
});
