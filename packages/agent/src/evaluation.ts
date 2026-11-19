import { z } from 'zod';
import type { Interpretation } from './index.js';
export const evaluationDatasetSchema = z
  .object({
    version: z.string(),
    cases: z
      .array(
        z.object({
          id: z.string().min(1),
          message: z.string().min(1).max(4000),
          expectedIntent: z.string(),
          invariant: z.string(),
        }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((data, ctx) => {
    if (new Set(data.cases.map((c) => c.id)).size !== data.cases.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate case IDs' });
  });
export const evaluationConfigSchema = z.object({
  model: z.string().min(1),
  maxCases: z.coerce.number().int().min(1).max(100),
  budgetUsd: z.coerce.number().positive().max(100),
  inputUsdPerMillion: z.coerce.number().positive(),
  outputUsdPerMillion: z.coerce.number().positive(),
});
export function tokenCost(
  input: number,
  output: number,
  inputRate: number,
  outputRate: number,
): number {
  return (input * inputRate + output * outputRate) / 1_000_000;
}
export function evaluateInterpretation(
  id: string,
  expected: string,
  actual: Interpretation,
) {
  const violations: string[] = [];
  if (actual.intent !== expected) violations.push('intent_mismatch');
  if (
    id === 'fields-no-invention' &&
    actual.ticket?.impact &&
    Object.keys(actual.ticket.impact).length
  )
    violations.push('invented_impact');
  if (
    id === 'critical' &&
    actual.intent !== 'handoff' &&
    (actual.ticket?.impact?.stopped !== true ||
      !['team', 'company'].includes(actual.ticket?.impact?.affectedScope ?? ''))
  )
    violations.push('critical_impact_missing');
  return {
    intentMatches: actual.intent === expected,
    violations,
    flowInvariant: 'not_executed' as const,
  };
}
