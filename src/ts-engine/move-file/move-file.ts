import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { MoveFileActionResult } from "../../operations/engine.js";
import type { ProjectHost } from "../project/project-host.js";
import { relocate } from "../relocate/relocate.js";

/**
 * Full moveFile workflow for TypeScript/JavaScript files.
 *
 * Precondition: `oldPath` must exist.
 */
export async function tsMoveFile(
  engine: ProjectHost,
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
): Promise<MoveFileActionResult> {
  await relocate(engine, oldPath, newPath, [{ oldPath, newPath }], scope);
  scope.recordModified(newPath);

  return { oldPath, newPath };
}
