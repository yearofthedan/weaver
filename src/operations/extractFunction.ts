import type { WorkspaceScope } from "../domain/workspace-scope.js";
import { assertFileExists } from "../utils/assert-file.js";
import type { Engine, ExtractFunctionResult } from "./engine.js";

export async function extractFunction(
  engine: Engine,
  file: string,
  startLine: number,
  startCol: number,
  endLine: number,
  endCol: number,
  functionName: string,
  scope: WorkspaceScope,
): Promise<ExtractFunctionResult> {
  assertFileExists(file, scope.fs);
  return engine.extractFunction(file, startLine, startCol, endLine, endCol, functionName, scope);
}
