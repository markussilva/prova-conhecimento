/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          module: 'ESNext',
          moduleResolution: 'Bundler',
          target: 'ES2023',
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          esModuleInterop: true,
          isolatedModules: true,
        },
      },
    ],
  },
  moduleNameMapper: {
    '^@nexo/(shared|auth|agent)$': '<rootDir>/packages/$1/src/index.ts',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  testMatch: ['<rootDir>/**/*.spec.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  coverageProvider: 'v8',
  collectCoverageFrom: [
    'packages/shared/src/policies/*.ts',
    '!**/*.spec.ts',
    'apps/assist/src/modules/agent/application/usecases/processar-mensagem.usecase.ts',
    'apps/assist/src/modules/agent/application/usecases/conduzir-chamado.usecase.ts',
    'apps/assist/src/modules/operacoes/application/usecases/*.usecase.ts',
    'apps/chamados/src/modules/chamado/application/usecases/operar-chamado.usecase.ts',
  ],
  coverageThreshold: {
    global: { lines: 95, functions: 95, statements: 95, branches: 90 },
  },
  clearMocks: true,
};
