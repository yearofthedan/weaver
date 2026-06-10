import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 60_000,
    include: ["eval/**/*.test.ts"],
    exclude: ["eval/cases/**/*.llm.test.ts"],
  },
});
