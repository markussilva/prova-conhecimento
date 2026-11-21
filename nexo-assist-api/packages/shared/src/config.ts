import { z } from 'zod';
export const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    ASSIST_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    CHAMADOS_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    ASSIST_DATABASE_URL: z.string().url(),
    CHAMADOS_DATABASE_URL: z.string().url(),
    REDIS_HOST: z.string().default('127.0.0.1'),
    REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
    JWT_SECRET: z.string().min(32),
    CHAMADOS_API_URL: z.string().url(),
    LEGACY_SIMULATION: z.enum(['off', 'unavailable', 'delay']).default('off'),
    LEGACY_DELAY_MS: z.coerce.number().int().min(0).max(30000).default(0),
    LLM_MODE: z.enum(['disabled', 'mastra']).default('disabled'),
    LLM_MODEL: z.string().default(''),
    AGENT_CONFIDENCE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.8),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.LEGACY_SIMULATION !== 'off')
      ctx.addIssue({
        code: 'custom',
        path: ['LEGACY_SIMULATION'],
        message: 'Simulation forbidden in production',
      });
    if (env.LLM_MODE === 'mastra' && !env.LLM_MODEL)
      ctx.addIssue({
        code: 'custom',
        path: ['LLM_MODEL'],
        message: 'LLM_MODEL required in mastra mode',
      });
    if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('replace-'))
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'Replace example secret',
      });
  });
export const readEnvironment = () => environmentSchema.parse(process.env);
