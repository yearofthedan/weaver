import { EngineError } from "../domain/errors.js";
import { isSensitiveFile } from "../domain/security.js";
import type { WorkspaceScope } from "../domain/workspace-scope.js";
import { assertFileExists } from "../utils/assert-file.js";
import type { Engine } from "./engine.js";
import type { DeleteFileResult } from "./types.js";

export async function deleteFile(
  engine: Engine,
  targetFile: string,
  scope: WorkspaceScope,
): Promise<DeleteFileResult> {
  const absTarget = assertFileExists(targetFile, scope.fs);

  if (isSensitiveFile(absTarget)) {
    throw new EngineError(`Refusing to delete sensitive file: ${absTarget}`, "SENSITIVE_FILE");
  }

  const { importRefsRemoved } = await engine.deleteFile(absTarget, scope);

  return {
    deletedFile: absTarget,
    filesModified: scope.modified,
    filesSkipped: scope.skipped,
    importRefsRemoved,
  };
}
