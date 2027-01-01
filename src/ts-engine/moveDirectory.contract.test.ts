import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { FIXTURES, fixtureTest as test } from '../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../domain/workspace-scope.js';
import { moveDirectory } from '../operations/moveDirectory.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { TsMorphEngine } from './engine.js';

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe('moveDirectory against TsMorphEngine', () => {
  test('removes the old directory tree after a successful move', async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.moveDirTs.name);
    const compiler = new TsMorphEngine();
    const oldPath = `${dir}/src/utils`;

    await moveDirectory(compiler, oldPath, `${dir}/src/lib/helpers`, makeScope(dir));

    expect(fs.existsSync(oldPath)).toBe(false);
  });

  test('skips symlinks in directory enumeration', async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.moveDirTs.name);
    const compiler = new TsMorphEngine();

    const symlinkPath = path.join(dir, 'src/utils/link-to-app');
    fs.symlinkSync(path.join(dir, 'src/app.ts'), symlinkPath);

    const result = await moveDirectory(
      compiler,
      `${dir}/src/utils`,
      `${dir}/src/lib/helpers`,
      makeScope(dir),
    );

    const movedPaths = result.filesMoved.map((f) => path.basename(f));
    expect(movedPaths).not.toContain('link-to-app');
    expect(movedPaths).toContain('a.ts');
    expect(movedPaths).toContain('b.ts');
  });

  describe('empty directory', () => {
    test('returns empty arrays and no error for a directory with no files', async ({
      seedNamedFixture,
    }) => {
      await seedNamedFixture(FIXTURES.moveDirTs.name);
      const tmpRoot = fs.mkdtempSync(path.join(fs.realpathSync('/tmp'), 'move-dir-empty-'));
      try {
        const emptyDir = path.join(tmpRoot, 'source');
        fs.mkdirSync(emptyDir);
        const destDir = path.join(tmpRoot, 'dest');
        const compiler = new TsMorphEngine();
        const scope = makeScope(tmpRoot);

        const result = await moveDirectory(compiler, emptyDir, destDir, scope);

        expect(result.filesMoved).toEqual([]);
        expect(result.filesModified).toEqual([]);
        expect(result.filesSkipped).toEqual([]);
        expect(result.oldPath).toBe(emptyDir);
        expect(result.newPath).toBe(destDir);
      } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
      }
    });

    test('allows moving into an existing but empty destination directory', async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.moveDirTs.name);
      fs.mkdirSync(`${dir}/src/empty-dest`);

      const result = await moveDirectory(
        new TsMorphEngine(),
        `${dir}/src/utils`,
        `${dir}/src/empty-dest`,
        makeScope(dir),
      );

      expect(result.filesMoved.length).toBeGreaterThan(0);
    });
  });
});
