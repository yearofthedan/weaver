import { describe, expect, it, vi } from 'vite-plus/test';
import type { WorkspaceScope } from '../../domain/workspace-scope.js';
import type { Engine, FileTextEdit } from '../../operations/engine.js';
import { applyRenameEdits } from './apply-rename-edits.js';

function makeCompiler(fileContents: Record<string, string>): Pick<Engine, 'readFile'> {
  return {
    readFile: (path: string) => fileContents[path] ?? '',
  };
}

function makeScope(inside: string[]) {
  const written = new Map<string, string>();
  const skipped: string[] = [];
  const modified: string[] = [];
  return {
    contains: (p: string) => inside.includes(p),
    recordSkipped: (p: string) => skipped.push(p),
    writeFile: (p: string, content: string) => {
      written.set(p, content);
      modified.push(p);
    },
    recordModified: vi.fn(),
    _written: written,
    _skipped: skipped,
    _modified: modified,
  };
}

describe('applyRenameEdits', () => {
  describe('files within scope', () => {
    it('applies text edits to files inside the workspace', () => {
      const edits: FileTextEdit[] = [
        {
          fileName: '/workspace/src/importer.ts',
          textChanges: [{ span: { start: 22, length: 9 }, newText: './lib/a' }],
        },
      ];
      const originalContent = 'import { a } from "./utils/a";\n';
      const compiler = makeCompiler({ '/workspace/src/importer.ts': originalContent });
      const scope = makeScope(['/workspace/src/importer.ts']);

      applyRenameEdits(compiler, edits, scope as unknown as WorkspaceScope);

      expect(scope._written.has('/workspace/src/importer.ts')).toBe(true);
      expect(scope._written.get('/workspace/src/importer.ts')).toContain('./lib/a');
    });
  });

  describe('files outside workspace scope', () => {
    it('records files outside scope as skipped without writing them', () => {
      const edits: FileTextEdit[] = [
        {
          fileName: '/outside/other.ts',
          textChanges: [{ span: { start: 10, length: 5 }, newText: 'new' }],
        },
      ];
      const compiler = makeCompiler({ '/outside/other.ts': 'some content' });
      const scope = makeScope([]);

      applyRenameEdits(compiler, edits, scope as unknown as WorkspaceScope);

      expect(scope._skipped).toContain('/outside/other.ts');
      expect(scope._written.has('/outside/other.ts')).toBe(false);
    });

    it('processes in-scope files even when mixed with out-of-scope files', () => {
      const edits: FileTextEdit[] = [
        {
          fileName: '/outside/other.ts',
          textChanges: [{ span: { start: 5, length: 3 }, newText: 'x' }],
        },
        {
          fileName: '/workspace/src/importer.ts',
          textChanges: [{ span: { start: 0, length: 6 }, newText: 'import' }],
        },
      ];
      const compiler = makeCompiler({
        '/outside/other.ts': 'outside',
        '/workspace/src/importer.ts': 'import',
      });
      const scope = makeScope(['/workspace/src/importer.ts']);

      applyRenameEdits(compiler, edits, scope as unknown as WorkspaceScope);

      expect(scope._written.has('/workspace/src/importer.ts')).toBe(true);
      expect(scope._skipped).toContain('/outside/other.ts');
      expect(scope._written.has('/outside/other.ts')).toBe(false);
    });
  });
});
