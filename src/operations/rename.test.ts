import { describe, expect, it } from 'vite-plus/test';
import { WorkspaceScope } from '../domain/workspace-scope.js';
import { InMemoryFileSystem } from '../ports/__testHelpers__/in-memory-filesystem.js';
import type { Engine } from './engine.js';
import { rename } from './rename.js';

describe('rename operation', () => {
  it('throws FILE_NOT_FOUND for a missing source file', async () => {
    const fakeEngine = {} as Engine;
    const scope = new WorkspaceScope('/ws', new InMemoryFileSystem());

    await expect(
      rename(fakeEngine, '/ws/src/does-not-exist.ts', 1, 1, 'foo', scope),
    ).rejects.toMatchObject({ code: 'FILE_NOT_FOUND' });
  });
});
