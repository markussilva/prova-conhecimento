import base from './jest.config.mjs';
/** @type {import('jest').Config} */
export default {
  ...base,
  testMatch: ['<rootDir>/apps/**/*.acceptance.ts'],
  testTimeout: 15000,
  collectCoverage: false,
};
