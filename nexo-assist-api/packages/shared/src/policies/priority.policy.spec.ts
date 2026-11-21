import { describe, expect, it } from '@jest/globals';
import { classifyPriority } from './priority.policy.js';
import type { Impact } from '../contracts/ticket.js';
const base: Impact = {
  affectedScope: 'person',
  stopped: false,
  commitmentToday: false,
  workaround: false,
};
describe('Anexo A: prioridade por impacto e urgência', () => {
  it.each(['team', 'company'] as const)(
    'parada de %s é crítica mesmo com compromisso hoje',
    (affectedScope) => {
      expect(
        classifyPriority({
          ...base,
          affectedScope,
          stopped: true,
          commitmentToday: true,
        }),
      ).toBe('critical');
    },
  );
  it('pessoa impedida de trabalhar é alta', () =>
    expect(classifyPriority({ ...base, stopped: true })).toBe('high'));
  it('compromisso no mesmo dia é alta', () =>
    expect(classifyPriority({ ...base, commitmentToday: true })).toBe('high'));
  it('alternativa permite prioridade média', () =>
    expect(classifyPriority({ ...base, workaround: true })).toBe('medium'));
  it('pedido sem urgência é baixa', () =>
    expect(classifyPriority(base)).toBe('low'));
  it('equipe afetada sem parada não é automaticamente crítica', () =>
    expect(classifyPriority({ ...base, affectedScope: 'team' })).toBe('low'));
});
