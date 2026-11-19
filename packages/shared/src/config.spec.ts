import { describe, expect, it } from '@jest/globals';
import { environmentSchema } from './config.js';
const base = {
  ASSIST_DATABASE_URL: 'postgresql://localhost/assist',
  CHAMADOS_DATABASE_URL: 'postgresql://localhost/chamados',
  CHAMADOS_API_URL: 'http://localhost:3001',
  JWT_SECRET: 'a'.repeat(32),
};
describe('simulação do legado', () => {
  it('fica desligada por padrão e exige limites válidos', () => {
    expect(environmentSchema.parse(base).LEGACY_SIMULATION).toBe('off');
    expect(
      environmentSchema.safeParse({ ...base, LEGACY_DELAY_MS: 30001 }).success,
    ).toBe(false);
  });
  it('não permite ativar falhas simuladas em produção', () => {
    expect(
      environmentSchema.safeParse({
        ...base,
        NODE_ENV: 'production',
        LEGACY_SIMULATION: 'unavailable',
      }).success,
    ).toBe(false);
    expect(
      environmentSchema.safeParse({
        ...base,
        NODE_ENV: 'production',
        LEGACY_SIMULATION: 'off',
      }).success,
    ).toBe(true);
  });
});
