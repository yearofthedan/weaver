import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 60_000,
    include: ["src/**/*.test.ts"],
    exclude: ["src/__testHelpers__/fixtures/*/**", "src/**/*.integration.test.ts"],
    setupFiles: ["./src/__testHelpers__/test-cleanup.ts"],
  },
});
