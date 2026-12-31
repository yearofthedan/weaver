import { type Diagnostic, DiagnosticCategory } from "typescript/sync";
import type { GetTypeErrorsResult, TypeDiagnostic } from "../../operations/types.js";
import { MAX_DIAGNOSTICS } from "../../operations/types.js";

export function semanticErrorReport(diagnostics: readonly Diagnostic[]): GetTypeErrorsResult {
  const errors = diagnostics.filter((d) => d.category === DiagnosticCategory.Error);
  return {
    diagnostics: errors.slice(0, MAX_DIAGNOSTICS).map(
      (d): TypeDiagnostic => ({
        file: d.fileName ?? "",
        line: (d.startPosition?.line ?? 0) + 1,
        col: (d.startPosition?.character ?? 0) + 1,
        code: d.code,
        message: d.text,
      }),
    ),
    errorCount: errors.length,
  };
}
