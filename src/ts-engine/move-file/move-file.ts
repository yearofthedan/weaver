import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { MoveFileActionResult } from "../../operations/engine.js";
import { relocate } from "../file-rename/relocate.js";
import type { ProjectHost } from "../project/project-host.js";

/**
 * Full moveFile workflow for TypeScript/JavaScript files: moves the file and
 * rewrites the imports the move breaks, including the file's own.
 *
 * Precondition: `oldPath` must exist.
 */
export async function tsMoveFile(
  engine: ProjectHost,
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
): Promise<MoveFileActionResult> {
  await relocate(engine, scope, oldPath, newPath, [oldPath]);
  scope.recordModified(newPath);
  return { oldPath, newPath };
}
