import * as path from "node:path";
import type { WorkspaceScope } from "../domain/workspace-scope.js";
import { assertFileExists } from "../utils/assert-file.js";
import type { Engine } from "./engine.js";
import type { MoveSymbolResult } from "./types.js";

export async function moveSymbol(
  engine: Engine,
  sourceFile: string,
  symbolName: string,
  destFile: string,
  scope: WorkspaceScope,
  options?: { force?: boolean },
): Promise<MoveSymbolResult> {
  const absSource = assertFileExists(sourceFile, scope.fs);
  const absDest = path.resolve(destFile);

  await engine.moveSymbol(absSource, symbolName, absDest, scope, options);

  return {
    filesModified: scope.modified,
    filesSkipped: scope.skipped,
    symbolName,
    sourceFile: absSource,
    destFile: absDest,
  };
}
