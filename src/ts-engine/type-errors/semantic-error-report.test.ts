import ts from "typescript";
import { describe, expect, it } from "vitest";
import { semanticErrorReport } from "./semantic-error-report.js";

function diagnostic(category: ts.DiagnosticCategory, code: number): ts.Diagnostic {
  return {
    category,
    code,
    file: undefined,
    start: undefined,
    length: undefined,
    messageText: `message ${code}`,
  };
}

function serviceReturning(diagnostics: ts.Diagnostic[]): ts.LanguageService {
  return { getSemanticDiagnostics: () => diagnostics } as unknown as ts.LanguageService;
}

describe("semanticErrorReport", () => {
  it("keeps errors and drops every other category", () => {
    const ls = serviceReturning([
      diagnostic(ts.DiagnosticCategory.Error, 2307),
      diagnostic(ts.DiagnosticCategory.Warning, 6133),
      diagnostic(ts.DiagnosticCategory.Suggestion, 80001),
      diagnostic(ts.DiagnosticCategory.Message, 90001),
    ]);

    const result = semanticErrorReport(ls, ["/any/file.ts"]);

    expect(result.diagnostics.map((d) => d.code)).toEqual([2307]);
    expect(result.errorCount).toBe(1);
  });

  it("keeps only the top message of a chained diagnostic", () => {
    const chain: ts.DiagnosticMessageChain = {
      messageText: "Type 'string' is not assignable to type 'number'.",
      category: ts.DiagnosticCategory.Error,
      code: 2322,
      next: [
        {
          messageText: "The expected type comes from the return type of 'f'.",
          category: ts.DiagnosticCategory.Message,
          code: 2322,
        },
      ],
    };
    const ls = serviceReturning([
      { ...diagnostic(ts.DiagnosticCategory.Error, 2322), messageText: chain },
    ]);

    const result = semanticErrorReport(ls, ["/any/file.ts"]);

    expect(result.diagnostics[0].message).toBe("Type 'string' is not assignable to type 'number'.");
  });

  it("collects the errors of every file it is given", () => {
    const ls = {
      getSemanticDiagnostics: (fileName: string) =>
        fileName === "/a.ts"
          ? [diagnostic(ts.DiagnosticCategory.Error, 1)]
          : [diagnostic(ts.DiagnosticCategory.Error, 2)],
    } as unknown as ts.LanguageService;

    const result = semanticErrorReport(ls, ["/a.ts", "/b.ts"]);

    expect(result.diagnostics.map((d) => d.code)).toEqual([1, 2]);
  });

  describe("cap", () => {
    it("reports the true total and flags truncation once past the cap", () => {
      const errors = Array.from({ length: 101 }, (_, i) =>
        diagnostic(ts.DiagnosticCategory.Error, i),
      );

      const result = semanticErrorReport(serviceReturning(errors), ["/any/file.ts"]);

      expect(result.diagnostics).toHaveLength(100);
      expect(result.errorCount).toBe(101);
      expect(result.truncated).toBe(true);
    });

    it("does not flag truncation at exactly the cap", () => {
      const errors = Array.from({ length: 100 }, (_, i) =>
        diagnostic(ts.DiagnosticCategory.Error, i),
      );

      const result = semanticErrorReport(serviceReturning(errors), ["/any/file.ts"]);

      expect(result.diagnostics).toHaveLength(100);
      expect(result.errorCount).toBe(100);
      expect(result.truncated).toBe(false);
    });
  });

  describe("position", () => {
    function onlyDiagnostic(d: ts.Diagnostic) {
      return semanticErrorReport(serviceReturning([d]), ["/any/file.ts"]).diagnostics[0];
    }

    it("maps a real source position to 1-based line and column", () => {
      const sourceFile = ts.createSourceFile(
        "/project/src/main.ts",
        "const a = 1;\nconst b = 2;\nconst c = 3;\n",
        ts.ScriptTarget.ESNext,
      );
      const start = "const a = 1;\n".length + "const ".length;

      const result = onlyDiagnostic({
        ...diagnostic(ts.DiagnosticCategory.Error, 2322),
        file: sourceFile,
        start,
      });

      expect(result).toEqual({
        file: "/project/src/main.ts",
        line: 2,
        col: 7,
        code: 2322,
        message: "message 2322",
      });
    });

    it("falls back to 1:1 for a diagnostic with no source position", () => {
      const result = onlyDiagnostic(diagnostic(ts.DiagnosticCategory.Error, 5000));

      expect(result).toMatchObject({ file: "", line: 1, col: 1 });
    });

    it("falls back to 1:1 for a file-level diagnostic that names a file but no offset", () => {
      const sourceFile = ts.createSourceFile(
        "/project/src/main.ts",
        "const a = 1;\n",
        ts.ScriptTarget.ESNext,
      );

      const result = onlyDiagnostic({
        ...diagnostic(ts.DiagnosticCategory.Error, 6059),
        file: sourceFile,
        start: undefined,
      });

      expect(result).toMatchObject({ file: "/project/src/main.ts", line: 1, col: 1 });
    });

    it("falls back to 1:1 for an offset with no file to resolve it against", () => {
      const result = onlyDiagnostic({
        ...diagnostic(ts.DiagnosticCategory.Error, 5001),
        file: undefined,
        start: 12,
      });

      expect(result).toMatchObject({ file: "", line: 1, col: 1 });
    });
  });
});
