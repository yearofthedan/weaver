import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { DeleteFileActionResult } from "../../operations/engine.js";
import { tsRemoveImportersOf } from "../imports/remove-importers.js";
import type { ProjectHost } from "../project/project-host.js";

/**
 * Engine-level action: remove all import references to `targetFile` from
 * TS/JS files within the workspace, physically delete the file,
 * and invalidate the engine project cache.
 *
 * `targetFile` must be an absolute path. `scope` controls workspace boundary
 * enforcement and file write tracking.
 */
export async function tsDeleteFile(
  engine: ProjectHost,
  targetFile: string,
  scope: WorkspaceScope,
): Promise<DeleteFileActionResult> {
  const importRefsRemoved = await tsRemoveImportersOf(engine, targetFile, scope);

  scope.fs.unlink(targetFile);
  engine.invalidateProject(targetFile);

  return { importRefsRemoved };
}
