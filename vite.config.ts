import { configDefaults, defineConfig } from 'vite-plus';

const ignorePatterns = [
  '**/*.md',
  'src/__testHelpers__/fixtures/**',
  'src/operations/*.scenarios/**',
  'warp.yaml',
];

export default defineConfig({
  fmt: {
    ignorePatterns,
    singleQuote: true,
    printWidth: 100,
    sortImports: { newlinesBetween: false },
  },
  lint: {
    jsPlugins: ['./scripts/lint-comments.mjs'],
    ignorePatterns,
    rules: {
      'comments/allowed-prefix': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/no-non-null-assertion': 'error',
    },
  },
  test: {
    environment: 'node',
    testTimeout: 60_000,
    include: ['src/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'src/__testHelpers__/fixtures/*/**'],
    setupFiles: ['./src/__testHelpers__/test-home.ts', './src/__testHelpers__/test-cleanup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/__testHelpers__/fixtures/*/**'],
      reporter: ['text', 'lcov'],
    },
  },
  staged: { '*': 'vp check --fix' },
});
