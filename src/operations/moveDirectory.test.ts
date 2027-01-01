import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { FIXTURES, fixtureTest as test } from '../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../domain/workspace-scope.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { makeMockCompiler } from './__testHelpers__/mock-compiler.js';
import { moveDirectory } from './moveDirectory.js';

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe('moveDirectory', () => {
  test('leaves all files at original paths when compiler.moveDirectory fails', async ({
    dir: _dir,
    seedNamedFixture,
  }) => {
    await seedNamedFixture(FIXTURES.moveDirTs.name);
    const tmpRoot = fs.mkdtempSync(path.join(fs.realpathSync('/tmp'), 'move-dir-atomic-'));
    try {
      const srcDir = path.join(tmpRoot, 'src');
      const destDir = path.join(tmpRoot, 'dest');
      fs.mkdirSync(srcDir);
      fs.writeFileSync(path.join(srcDir, 'plain.ts'), 'export const x = 1;');
      fs.writeFileSync(path.join(srcDir, 'Component.css'), '.widget {}');

      const compiler = makeMockCompiler({
        moveDirectory: () => Promise.reject(new Error('compiler exploded')),
      });

      await expect(moveDirectory(compiler, srcDir, destDir, makeScope(tmpRoot))).rejects.toThrow(
        'compiler exploded',
      );

      expect(fs.existsSync(path.join(srcDir, 'plain.ts'))).toBe(true);
      expect(fs.existsSync(path.join(srcDir, 'Component.css'))).toBe(true);
      expect(fs.existsSync(destDir)).toBe(false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
