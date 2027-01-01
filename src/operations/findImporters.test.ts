import { describe, expect, it } from 'vite-plus/test';
import { InMemoryFileSystem } from '../ports/__testHelpers__/in-memory-filesystem.js';
import { makeMockCompiler } from './__testHelpers__/mock-compiler.js';
import { findImporters } from './findImporters.js';

describe('findImporters', () => {
  it('resolves existence from the injected fs, not real disk', async () => {
    const memFs = new InMemoryFileSystem();
    memFs.writeFile('/ws/src/a.ts', '');
    const compiler = makeMockCompiler({
      getFileReferences: async () => [
        { fileName: '/ws/src/b.ts', textSpan: { start: 0, length: 3 } },
      ],
      readFile: () => "import './a'",
    });

    const result = await findImporters(compiler, '/ws/src/a.ts', memFs);

    expect(result.fileName).toBe('a.ts');
    expect(result.references).toHaveLength(1);
  });
});
