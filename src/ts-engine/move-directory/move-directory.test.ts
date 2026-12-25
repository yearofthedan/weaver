import * as fs from "node:fs";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIXTURES, makeDaemonScope, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsGetTypeErrors } from "../type-errors/type-errors.js";
import { tsMoveDirectory } from "./move-directory.js";

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe("tsMoveDirectory", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  describe("stale diagnostic parse cache (old path written again after the move)", () => {
    test("checks the new content at a moved-away file's old path, not the parse taken before the move", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.moveDirTs.name);
      const engine = new ProjectHost();
      const scope = makeDaemonScope(dir, engine);
      const oldFile = path.join(dir, "src", "utils", "a.ts");

      tsGetTypeErrors(engine, path.join(dir, "src", "app.ts"));

      await tsMoveDirectory(engine, `${dir}/src/utils`, `${dir}/src/helpers`, scope);

      fs.mkdirSync(path.dirname(oldFile), { recursive: true });
      fs.writeFileSync(oldFile, "export const bad: number = 'oops';\n");

      expect(tsGetTypeErrors(engine, oldFile)?.diagnostics.map((d) => d.code)).toContain(2322);
    });
  });

  describe("empty directory", () => {
    it("returns empty filesMoved for a directory with no files", async () => {
      const tmpRoot = fs.mkdtempSync(path.join(fs.realpathSync("/tmp"), "ts-move-dir-empty-"));
      dirs.push(tmpRoot);

      const emptyDir = path.join(tmpRoot, "source");
      fs.mkdirSync(emptyDir);
      const engine = new ProjectHost();

      const result = await tsMoveDirectory(
        engine,
        emptyDir,
        path.join(tmpRoot, "dest"),
        makeScope(tmpRoot),
      );

      expect(result.filesMoved).toEqual([]);
    });

    test("does not record any files in scope when directory has no source files", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.moveDirTs.name);
      const emptyDir = `${dir}/src/empty-utils`;
      fs.mkdirSync(emptyDir, { recursive: true });

      const compiler = new ProjectHost();
      const scope = makeScope(dir);

      await tsMoveDirectory(compiler, emptyDir, `${dir}/src/empty-lib`, scope);

      expect(scope.modified).toHaveLength(0);
    });
  });

  describe("writes through the injected FileSystem port", () => {
    test("moves the directory and enumerates its contents through scope.fs", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.moveDirTs.name);
      const engine = new ProjectHost();
      const nodeFs = new NodeFileSystem();
      const mkdirSpy = vi.spyOn(nodeFs, "mkdir");
      const renameSpy = vi.spyOn(nodeFs, "rename");
      const readdirSpy = vi.spyOn(nodeFs, "readdir");
      const scope = new WorkspaceScope(dir, nodeFs);

      const oldPath = `${dir}/src/utils`;
      const newPath = `${dir}/src/lib/helpers`;
      const result = await tsMoveDirectory(engine, oldPath, newPath, scope);

      expect(renameSpy).toHaveBeenCalledWith(oldPath, newPath);
      expect(mkdirSpy).toHaveBeenCalledWith(path.dirname(newPath), { recursive: true });
      expect(readdirSpy).toHaveBeenCalled();
      expect(result.filesMoved).toContain(`${dir}/src/lib/helpers/a.ts`);
    });
  });
});
