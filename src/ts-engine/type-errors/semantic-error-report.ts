import ts from "typescript";
import type { GetTypeErrorsResult, TypeDiagnostic } from "../../operations/types.js";
import { MAX_DIAGNOSTICS } from "../../operations/types.js";

/**
 * The semantic errors the language service reports for `fileNames`, as a response:
 * warnings, suggestions and messages are dropped, and the list is capped at
 * MAX_DIAGNOSTICS while `errorCount` keeps the true total.
 */
export function semanticErrorReport(
  ls: Pick<ts.LanguageService, "getSemanticDiagnostics">,
  fileNames: readonly string[],
): GetTypeErrorsResult {
  const errors = fileNames.flatMap((fileName) =>
    ls.getSemanticDiagnostics(fileName).filter((d) => d.category === ts.DiagnosticCategory.Error),
  );
  return {
    diagnostics: errors.slice(0, MAX_DIAGNOSTICS).map(toDiagnostic),
    errorCount: errors.length,
    truncated: errors.length > MAX_DIAGNOSTICS,
  };
}

function toDiagnostic(d: ts.Diagnostic): TypeDiagnostic {
  const sourceFile = d.file;
  const file = sourceFile?.fileName ?? "";
  let line = 1;
  let col = 1;
  if (sourceFile !== undefined && d.start !== undefined) {
    const lc = ts.getLineAndCharacterOfPosition(sourceFile, d.start);
    line = lc.line + 1;
    col = lc.character + 1;
  }
  return { file, line, col, code: d.code, message: messageOf(d.messageText) };
}

function messageOf(messageText: string | ts.DiagnosticMessageChain): string {
  return typeof messageText === "string" ? messageText : messageText.messageText;
}
