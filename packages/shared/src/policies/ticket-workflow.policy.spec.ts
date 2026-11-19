import { describe, expect, it } from '@jest/globals';
import {
  buildTicketDraft,
  mergeTicketFields,
  nextTicketQuestion,
  problemKey,
} from './ticket-workflow.policy.js';
import type { TicketDraft } from '../contracts/ticket.js';
const draft: TicketDraft = {
  title: 'VPN sem conexão',
  description: 'Não consigo acessar a VPN desde cedo.',
  type: 'INC',
  category: 'Rede e VPN',
  affected: 'Ana',
  problemKey: 'legacy-vpn',
  impact: {
    affectedScope: 'person',
    stopped: false,
    commitmentToday: false,
    workaround: true,
  },
};
describe('coleta de dados e preservação de chamado', () => {
  it('pergunta título inicialmente e impacto quando os demais campos estão completos', () => {
    expect(nextTicketQuestion({})?.field).toBe('title');
    expect(nextTicketQuestion({ ...draft, impact: undefined })?.field).toBe(
      'impact.affectedScope',
    );
    expect(nextTicketQuestion(draft)).toBeNull();
  });
  it.each(['description', 'type', 'category', 'affected'] as const)(
    'pergunta %s sem inventar valor',
    (field) => {
      const incomplete = { ...draft, [field]: undefined };
      expect(nextTicketQuestion(incomplete)?.field).toBe(field);
    },
  );
  it.each([
    'affectedScope',
    'stopped',
    'commitmentToday',
    'workaround',
  ] as const)('pergunta impacto %s preservando booleanos falsos', (field) => {
    expect(
      nextTicketQuestion({
        ...draft,
        impact: { ...draft.impact, [field]: undefined },
      })?.field,
    ).toBe(`impact.${field}`);
  });
  it('merge de impacto não apaga fatos anteriores', () => {
    expect(
      mergeTicketFields(
        { impact: { stopped: true, affectedScope: 'person' } },
        { impact: { workaround: false } },
      ).impact,
    ).toEqual({ stopped: true, affectedScope: 'person', workaround: false });
    expect(mergeTicketFields({}, {}).impact).toEqual({});
  });
  it('normaliza títulos/categorias e limita chave', () => {
    expect(problemKey('VPN SEM CONEXÃO', 'Rede e VPN')).toBe(
      problemKey('vpn sem conexao', 'Rede e VPN'),
    );
    expect(problemKey('x'.repeat(200), 'Software')).toHaveLength(160);
  });
  it('cria chave no servidor e preserva descrição e chave legada ao complementar', () => {
    const created = buildTicketDraft(draft);
    expect(created.problemKey).not.toBe('legacy-vpn');
    const updated = buildTicketDraft(
      { description: 'Também falha usando outra rede.' },
      draft,
    );
    expect(updated.problemKey).toBe('legacy-vpn');
    expect(updated.description).toContain(draft.description);
    expect(updated.description).toContain('Também falha');
    expect(buildTicketDraft({}, draft).description).toBe(draft.description);
    expect(
      buildTicketDraft({ description: draft.description }, draft).description,
    ).toBe(draft.description);
  });
  it('rejeita complemento que excede tamanho sem truncar o original', () => {
    expect(() =>
      buildTicketDraft({ description: 'x'.repeat(5000) }, draft),
    ).toThrow();
    expect(() => buildTicketDraft({})).toThrow();
  });
});
