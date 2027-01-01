import { defineConfig } from 'vite-plus';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60_000,
    include: ['eval/**/*.test.ts'],
    exclude: ['eval/cases/**/*.llm.test.ts'],
  },
});
