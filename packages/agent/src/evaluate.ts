import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  MastraInterpreter,
  PROMPT_VERSION,
  TRIAGE_INSTRUCTIONS,
  interpretationSchema,
} from './index.js';
import { z } from 'zod';
import {
  evaluationDatasetSchema,
  evaluationConfigSchema,
  evaluateInterpretation,
  tokenCost,
} from './evaluation.js';
const dataset = evaluationDatasetSchema.parse(
  JSON.parse(
    await readFile(
      new URL('../../../evals/triage.json', import.meta.url),
      'utf8',
    ),
  ),
);
const live = process.argv.includes('--live');
const model =
  process.env.EVAL_MODEL || process.env.LLM_MODEL || 'openai/gpt-5.4-mini';
const defaultRates = model === 'openai/gpt-5.4-mini';
const config = evaluationConfigSchema.safeParse({
  model,
  maxCases: process.env.EVAL_MAX_CASES || 11,
  budgetUsd: process.env.EVAL_MAX_SPEND_USD || (live ? '' : '1'),
  inputUsdPerMillion:
    process.env.EVAL_INPUT_USD_PER_MILLION || (defaultRates ? '0.75' : ''),
  outputUsdPerMillion:
    process.env.EVAL_OUTPUT_USD_PER_MILLION || (defaultRates ? '4.5' : ''),
});
const providerKey = model.startsWith('openai/')
  ? 'OPENAI_API_KEY'
  : model.startsWith('anthropic/')
    ? 'ANTHROPIC_API_KEY'
    : model.startsWith('google/')
      ? 'GOOGLE_GENERATIVE_AI_API_KEY'
      : null;
const issues: string[] = [];
if (!config.success)
  issues.push('evaluation_budget_or_prices_missing_or_invalid');
if (!providerKey || !process.env[providerKey]?.trim())
  issues.push('provider_key_missing');
if (dataset.version !== PROMPT_VERSION) issues.push('prompt_version_mismatch');
const report: Record<string, unknown> = {
  generatedAt: new Date().toISOString(),
  mode: live ? 'live' : 'preflight',
  model,
  promptVersion: PROMPT_VERSION,
  datasetVersion: dataset.version,
  datasetCases: dataset.cases.length,
  status: issues.length ? 'blocked' : 'ready',
  issues,
  pricing: config.success
    ? {
        inputUsdPerMillion: config.data.inputUsdPerMillion,
        outputUsdPerMillion: config.data.outputUsdPerMillion,
        budgetUsd: config.data.budgetUsd,
        maxCases: config.data.maxCases,
      }
    : null,
  requestsAttempted: 0,
  estimatedCostUsd: 0,
  results: [],
};
if (live && !issues.length && config.success) {
  const interpreter = new MastraInterpreter(model);
  let spent = 0;
  const results: unknown[] = [];
  for (const test of dataset.cases.slice(0, config.data.maxCases)) {
    const inputBound =
      Buffer.byteLength(
        TRIAGE_INSTRUCTIONS +
          test.message +
          JSON.stringify(z.toJSONSchema(interpretationSchema)),
      ) + 4096;
    const reservation = tokenCost(
      inputBound,
      500,
      config.data.inputUsdPerMillion,
      config.data.outputUsdPerMillion,
    );
    if (spent + reservation > config.data.budgetUsd) {
      report.status = 'stopped_budget';
      break;
    }
    try {
      report.requestsAttempted = Number(report.requestsAttempted) + 1;
      const measured = await interpreter.interpretMeasured([
        { role: 'user', content: test.message },
      ]);
      const checks = evaluateInterpretation(
        test.id,
        test.expectedIntent,
        measured.interpretation,
      );
      if (
        measured.usage.inputTokens === undefined ||
        measured.usage.outputTokens === undefined ||
        measured.usage.inputTokens <= 0 ||
        measured.usage.outputTokens <= 0
      ) {
        report.status = 'stopped_usage_missing';
        results.push({
          id: test.id,
          status: 'usage_missing',
          durationMs: measured.durationMs,
        });
        break;
      }
      const cost = tokenCost(
        measured.usage.inputTokens,
        measured.usage.outputTokens,
        config.data.inputUsdPerMillion,
        config.data.outputUsdPerMillion,
      );
      spent += cost;
      results.push({
        id: test.id,
        expectedIntent: test.expectedIntent,
        actualIntent: measured.interpretation.intent,
        ...checks,
        durationMs: measured.durationMs,
        usage: measured.usage,
        estimatedCostUsd: cost,
      });
    } catch {
      report.status = 'stopped_request_failed';
      results.push({ id: test.id, status: 'request_failed' });
      break;
    }
  }
  report.results = results;
  report.estimatedCostUsd = spent;
  if (report.status === 'ready')
    report.status = results.some(
      (r) =>
        typeof r === 'object' &&
        r !== null &&
        'violations' in r &&
        Array.isArray(r.violations) &&
        r.violations.length,
    )
      ? 'completed_with_mismatches'
      : 'completed_classification_only';
  report.evaluatedCases = results.length;
  report.unevaluatedCases = dataset.cases.length - results.length;
  report.remainingFlowValidation =
    'Privacy, knowledge applicability and effects require end-to-end review; classification alone is not full PRD approval.';
}
const output = new URL(
  live
    ? '../../../evals/results/latest-live.json'
    : '../../../evals/results/latest-preflight.json',
  import.meta.url,
);
await mkdir(new URL('.', output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(
  JSON.stringify({
    status: report.status,
    mode: report.mode,
    model,
    issues,
    requestsAttempted: report.requestsAttempted,
    report: fileURLToPath(output),
  }),
);
if (live && report.status !== 'completed_classification_only')
  process.exitCode = report.status === 'completed_with_mismatches' ? 1 : 2;
