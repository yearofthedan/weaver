import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 120_000,
    include: ["eval/cases/**/*.llm.test.ts"],
    globalSetup: ["eval/global-setup.llm.ts"],
    chaiConfig: { truncateThreshold: 0 },
  },
});
