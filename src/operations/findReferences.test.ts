import { describe, expect, it } from "vitest";
import { InMemoryFileSystem } from "../ports/in-memory-filesystem.js";
import { makeMockCompiler } from "./__testHelpers__/mock-compiler.js";
import { findReferences } from "./findReferences.js";

describe("findReferences action", () => {
  describe("existence check goes through the injected FileSystem", () => {
    it("resolves existence from the injected fs, not real disk", async () => {
      // Seed the file only in memory — it does not exist on disk, so the
      // laziest wrong impl (inline node:fs.existsSync) would throw FILE_NOT_FOUND.
      const memFs = new InMemoryFileSystem();
      memFs.writeFile("/ws/src/a.ts", "greetUser");
      const compiler = makeMockCompiler({
        getReferencesAtPosition: async () => [
          { fileName: "/ws/src/a.ts", textSpan: { start: 0, length: 9 } },
        ],
        readFile: () => "greetUser()",
      });

      const result = await findReferences(compiler, "/ws/src/a.ts", 1, 1, memFs);

      expect(result.symbolName).toBe("greetUser");
      expect(result.references).toHaveLength(1);
    });
  });
});
