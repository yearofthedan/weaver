import { EngineError } from "../../domain/errors.js";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { ExtractFunctionResult } from "../../operations/engine.js";
import { applyTextEdits, lineColToOffset } from "../../utils/text-utils.js";
import type { ProjectHost } from "../project/project-host.js";
import { applyExtractSymbol } from "./extract-symbol.js";

export async function tsExtractFunction(
  engine: ProjectHost,
  file: string,
  startLine: number,
  startCol: number,
  endLine: number,
  endCol: number,
  functionName: string,
  scope: WorkspaceScope,
): Promise<ExtractFunctionResult> {
  const content = scope.fs.readFile(file);

  let startOffset: number;
  let endOffset: number;
  try {
    startOffset = lineColToOffset(content, startLine, startCol);
    endOffset = lineColToOffset(content, endLine, endCol);
  } catch (e) {
    throw new EngineError(
      e instanceof RangeError ? e.message : "Invalid selection range",
      "NOT_SUPPORTED",
    );
  }

  const ls = engine.getLanguageServiceForFile(file);
  const exclusiveEndOffset = endOffset + 1;
  const range = { pos: startOffset, end: exclusiveEndOffset };
  const modifiedEdits = applyExtractSymbol(ls, file, range, content, functionName);

  for (const fileEdit of modifiedEdits) {
    if (!scope.contains(fileEdit.fileName)) {
      scope.recordSkipped(fileEdit.fileName);
      continue;
    }
    const original = scope.fs.readFile(fileEdit.fileName);
    const updated = applyTextEdits(original, fileEdit.textChanges);
    scope.writeFile(fileEdit.fileName, updated);
  }

  engine.invalidateProject(file);
  const extracted = engine.getFunction(file, functionName);
  if (!extracted) {
    throw new EngineError(
      `Extracted function '${functionName}' not found after writing — this is a bug`,
      "INTERNAL_ERROR",
    );
  }
  const parameterCount = extracted.parameters.length;

  return {
    filesModified: scope.modified,
    filesSkipped: scope.skipped,
    functionName,
    parameterCount,
  };
}
