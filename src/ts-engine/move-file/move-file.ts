import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { ProjectHost } from "../project/project-host.js";
import { relocate } from "../relocate/relocate.js";

/**
 * Moves one file and repoints its importers and its own imports.
 *
 * Precondition: `oldPath` must exist.
 */
export async function tsMoveFile(
  engine: ProjectHost,
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
): Promise<void> {
  await relocate(engine, oldPath, newPath, [{ oldPath, newPath }], scope);
  scope.recordRename(oldPath, newPath);
}
