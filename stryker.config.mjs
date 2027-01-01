// @ts-check
/** @type {import('@stryker-mutator/core').PartialStrykerOptions} */
const config = {
  plugins: ['@stryker-mutator/vitest-runner'],
  testRunner: 'vitest',
  disableTypeChecks: 'src/!(__testHelpers__)/**/*.ts',
  vitest: {
    configFile: 'vitest.stryker.config.ts',
    related: false,
    pool: 'forks',
  },
  mutate: [
    // simplified: mutates utils, domain and ports only; upgrade when a run that adds ts-engine, operations and adapters finishes within the CI job's 90-minute timeout.
    'src/utils/**/*.ts',
    'src/domain/**/*.ts',
    'src/ports/**/*.ts',
    '!src/**/__testHelpers__/**',
    '!src/**/*.test.ts',
  ],
  mutator: {
    excludedMutations: ['StringLiteral', 'ArrayDeclaration'],
  },
  reporters: ['html', 'json', 'clear-text', 'progress'],
  htmlReporter: {
    fileName: 'reports/mutation/mutation.html',
  },
  jsonReporter: {
    fileName: 'reports/mutation/mutation.json',
  },
  thresholds: {
    high: 80,
    low: 60,
    break: 75,
  },
  ignorePatterns: [
    '.pnpm-store',
    'dist',
    'docs',
    'eval',
    '.vite-hooks',
    '.claude',
    '.github',
    '.devcontainer',
    'scripts',
  ],
  incremental: true,
  coverageAnalysis: 'perTest',
  timeoutMS: 120_000,
  concurrency: 4,
};

export default config;
