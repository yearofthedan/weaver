import { type Diagnostic, DiagnosticCategory, type RootedFilePath } from 'typescript/sync';
import { describe, expect, it } from 'vite-plus/test';
import { semanticErrorReport } from './semantic-error-report.js';

function diagnostic(overrides: Partial<Diagnostic> = {}): Diagnostic {
  return { pos: 0, end: 0, code: 0, category: DiagnosticCategory.Error, text: '', ...overrides };
}

const FILE = '/project/src/main.ts' as RootedFilePath;

describe('semanticErrorReport', () => {
  it('keeps errors and drops every other category', () => {
    const result = semanticErrorReport([
      diagnostic({ category: DiagnosticCategory.Error, code: 2307 }),
      diagnostic({ category: DiagnosticCategory.Warning, code: 6133 }),
      diagnostic({ category: DiagnosticCategory.Suggestion, code: 80001 }),
      diagnostic({ category: DiagnosticCategory.Message, code: 90001 }),
    ]);

    expect(result.diagnostics.map((d) => d.code)).toEqual([2307]);
    expect(result.errorCount).toBe(1);
  });

  it('reads the top message of a diagnostic that also carries a chain', () => {
    const result = semanticErrorReport([
      diagnostic({
        code: 2322,
        text: "Type 'string' is not assignable to type 'number'.",
        messageChain: [
          diagnostic({
            code: 2322,
            text: "The expected type comes from the return type of 'f'.",
            category: DiagnosticCategory.Message,
          }),
        ],
      }),
    ]);

    expect(result.diagnostics[0].message).toBe("Type 'string' is not assignable to type 'number'.");
  });

  describe('cap', () => {
    it('caps the list at 100 and reports the true total above it', () => {
      const errors = Array.from({ length: 101 }, (_, i) => diagnostic({ code: i }));

      const result = semanticErrorReport(errors);

      expect(result.diagnostics).toHaveLength(100);
      expect(result.errorCount).toBe(101);
    });

    it('keeps every error when the count is exactly the cap', () => {
      const errors = Array.from({ length: 100 }, (_, i) => diagnostic({ code: i }));

      const result = semanticErrorReport(errors);

      expect(result.diagnostics).toHaveLength(100);
      expect(result.errorCount).toBe(100);
    });
  });

  describe('position', () => {
    it('maps a zero-based line and character to 1-based line and column', () => {
      const result = semanticErrorReport([
        diagnostic({ code: 2322, fileName: FILE, startPosition: { line: 1, character: 6 } }),
      ]);

      expect(result.diagnostics[0]).toEqual({
        file: FILE,
        line: 2,
        col: 7,
        code: 2322,
        message: '',
      });
    });

    it('falls back to 1:1 for a diagnostic with no source position', () => {
      const result = semanticErrorReport([diagnostic({ code: 5000 })]);

      expect(result.diagnostics[0]).toMatchObject({ file: '', line: 1, col: 1 });
    });

    it('falls back to 1:1 for a file-level diagnostic that names a file but no position', () => {
      const result = semanticErrorReport([diagnostic({ code: 6059, fileName: FILE })]);

      expect(result.diagnostics[0]).toMatchObject({ file: FILE, line: 1, col: 1 });
    });
  });
});
