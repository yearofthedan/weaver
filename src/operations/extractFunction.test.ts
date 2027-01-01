import { describe, expect, it } from "vite-plus/test";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { InMemoryFileSystem } from "../ports/__testHelpers__/in-memory-filesystem.js";
import type { Engine } from "./engine.js";
import { extractFunction } from "./extractFunction.js";

function scopeWith(files: Record<string, string> = {}): WorkspaceScope {
  const vfs = new InMemoryFileSystem();
  for (const [path, content] of Object.entries(files)) {
    vfs.writeFile(path, content);
  }
  return new WorkspaceScope("/ws", vfs);
}

describe("extractFunction operation", () => {
  it("throws FILE_NOT_FOUND for a missing source file", async () => {
    const fakeEngine = {} as Engine;

    await expect(
      extractFunction(fakeEngine, "/ws/src/does-not-exist.ts", 1, 1, 1, 10, "myFn", scopeWith()),
    ).rejects.toMatchObject({ code: "FILE_NOT_FOUND" });
  });
});
