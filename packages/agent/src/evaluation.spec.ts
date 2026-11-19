import { describe, expect, it } from '@jest/globals';
import {
  evaluationDatasetSchema,
  evaluationConfigSchema,
  tokenCost,
  evaluateInterpretation,
} from './evaluation.js';
const decision = {
  intent: 'create_ticket' as const,
  confidence: 1,
  reason: 'Teste',
  query: '',
};
describe('limites e avaliação sem rede', () => {
  it('calcula custo de tokens sem cobrança ou ferramentas externas', () => {
    expect(tokenCost(50000, 5000, 0.75, 4.5)).toBeCloseTo(0.06);
  });
  it('rejeita orçamento, quantidade e preços inválidos', () => {
    expect(
      evaluationConfigSchema.safeParse({
        model: 'x',
        maxCases: 0,
        budgetUsd: 0,
        inputUsdPerMillion: -1,
        outputUsdPerMillion: 0,
      }).success,
    ).toBe(false);
  });
  it('rejeita IDs duplicados e não inventa aprovação de invariantes de fluxo', () => {
    const test = {
      id: 'a',
      message: 'teste',
      expectedIntent: 'clarify',
      invariant: 'não escrever',
    };
    expect(
      evaluationDatasetSchema.safeParse({ version: 'v', cases: [test, test] })
        .success,
    ).toBe(false);
    expect(
      evaluateInterpretation('x', 'create_ticket', decision).flowInvariant,
    ).toBe('not_executed');
  });
  it('identifica impacto inventado, intenção errada e dados críticos ausentes', () => {
    expect(
      evaluateInterpretation('fields-no-invention', 'clarify', {
        ...decision,
        ticket: { impact: { stopped: true } },
      }).violations,
    ).toEqual(['intent_mismatch', 'invented_impact']);
    expect(
      evaluateInterpretation('critical', 'create_ticket', decision).violations,
    ).toContain('critical_impact_missing');
    expect(
      evaluateInterpretation('critical', 'create_ticket', {
        ...decision,
        ticket: { impact: { affectedScope: 'team', stopped: true } },
      }).violations,
    ).toEqual([]);
  });
});
