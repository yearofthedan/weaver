import ts from "typescript";
import type { GetTypeErrorsResult, TypeDiagnostic } from "../../operations/types.js";
import { MAX_DIAGNOSTICS } from "../../operations/types.js";

export function extractDiagnosticMessage(messageText: string | ts.DiagnosticMessageChain): string {
  return typeof messageText === "string" ? messageText : messageText.messageText;
}

export function toDiagnostic(
  d: ReturnType<ts.LanguageService["getSemanticDiagnostics"]>[number],
): TypeDiagnostic {
  const sourceFile = d.file;
  const file = sourceFile?.fileName ?? "";
  let line = 1;
  let col = 1;
  if (sourceFile !== undefined && d.start !== undefined) {
    const lc = ts.getLineAndCharacterOfPosition(sourceFile, d.start);
    line = lc.line + 1;
    col = lc.character + 1;
  }
  return { file, line, col, code: d.code, message: extractDiagnosticMessage(d.messageText) };
}

export function semanticErrors(
  ls: Pick<ts.LanguageService, "getSemanticDiagnostics">,
  fileName: string,
): ts.Diagnostic[] {
  return ls
    .getSemanticDiagnostics(fileName)
    .filter((d) => d.category === ts.DiagnosticCategory.Error);
}

export function capDiagnostics(errors: ts.Diagnostic[]): GetTypeErrorsResult {
  return {
    diagnostics: errors.slice(0, MAX_DIAGNOSTICS).map(toDiagnostic),
    errorCount: errors.length,
    truncated: errors.length > MAX_DIAGNOSTICS,
  };
}
