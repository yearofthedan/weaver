import { describe, expect } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { InMemoryFileSystem } from "../ports/in-memory-filesystem.js";
import { makeMockCompiler } from "./__testHelpers__/mock-compiler.js";
import { getDefinition } from "./getDefinition.js";

describe("getDefinition action", () => {
  describe("existence check goes through the injected FileSystem", () => {
    test("resolves existence from the injected fs, not real disk", async () => {
      // File seeded only in memory — the inline node:fs.existsSync it replaced
      // would throw FILE_NOT_FOUND here.
      const memFs = new InMemoryFileSystem();
      memFs.writeFile("/ws/src/a.ts", "greetUser");
      const compiler = makeMockCompiler({
        getDefinitionAtPosition: async () => [
          { name: "greetUser", fileName: "/ws/src/a.ts", textSpan: { start: 0, length: 9 } },
        ],
        readFile: () => "greetUser()",
      });

      const result = await getDefinition(compiler, "/ws/src/a.ts", 1, 1, memFs);

      expect(result.symbolName).toBe("greetUser");
      expect(result.definitions).toHaveLength(1);
    });
  });
});
