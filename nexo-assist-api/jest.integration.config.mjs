import base from './jest.config.mjs';
/** @type {import('jest').Config} */
export default {
  ...base,
  testMatch: ['<rootDir>/apps/**/*.integration.ts'],
  testTimeout: 20000,
  collectCoverage: false,
};
