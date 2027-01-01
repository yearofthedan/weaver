import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, vi } from 'vite-plus/test';
import { fixtureTest as test } from '../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../domain/workspace-scope.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { deleteFile } from './deleteFile.js';
import type { Engine } from './engine.js';

function makeScope(workspace: string): WorkspaceScope {
  return new WorkspaceScope(workspace, new NodeFileSystem());
}

function makeStubEngine(overrides: Partial<Engine> = {}): Engine {
  return {
    resolveOffset: vi.fn(),
    getRenameLocations: vi.fn(),
    getReferencesAtPosition: vi.fn(),
    getDefinitionAtPosition: vi.fn(),
    getEditsForFileRename: vi.fn(),
    readFile: vi.fn(),
    afterFileRename: vi.fn(),
    afterSymbolMove: vi.fn(),
    moveDirectory: vi.fn(),
    deleteFile: vi.fn(),
    ...overrides,
  } as Engine;
}

describe('deleteFile operation', () => {
  test('refuses to delete a symlink to a sensitive file', async ({ dir }) => {
    fs.writeFileSync(path.join(dir, '.env'), 'API_KEY=secret\n');
    const link = path.join(dir, 'config.ts');
    fs.symlinkSync('.env', link);
    const engine = makeStubEngine();

    await expect(deleteFile(engine, link, makeScope(dir))).rejects.toMatchObject({
      code: 'SENSITIVE_FILE',
    });

    expect(engine.deleteFile).not.toHaveBeenCalled();
  });

  test("returns filesSkipped populated by the engine's work", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({ 'src/target.ts': 'export const x = 1;\n' });
    const targetFile = `${dir}/src/target.ts`;
    const skippedFile = `/outside/workspace/file.ts`;

    const scope = makeScope(dir);
    scope.recordSkipped(skippedFile);

    const engineDeleteFile = vi.fn().mockResolvedValue({ importRefsRemoved: 0 });
    const engine = makeStubEngine({ deleteFile: engineDeleteFile });

    const result = await deleteFile(engine, targetFile, scope);

    expect(result.filesSkipped).toContain(skippedFile);
    expect(result.filesSkipped).toStrictEqual(scope.skipped);
  });
});
