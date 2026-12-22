import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { TS_EXTENSIONS } from "../../utils/extensions.js";
import { walkFiles } from "../../utils/file-walk.js";
import { rewriteImportersOfMovedFile } from "../imports/rewrite-importers-of-moved-file.js";
import { rewriteMovedFileOwnImports } from "../imports/rewrite-own-imports.js";
import type { ProjectHost } from "../project/project-host.js";

export async function tsAfterFileRename(
  engine: ProjectHost,
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
): Promise<void> {
  const project = engine.getCachedProjectForFile(newPath);
  if (project) {
    const oldSf = project.getSourceFile(oldPath);
    if (oldSf) {
      project.removeSourceFile(oldSf);
    }
    try {
      project.addSourceFileAtPath(newPath);
    } catch {}
  }

  rewriteMovedFileOwnImports(oldPath, newPath, scope);

  rewriteImportersOfMovedFile(oldPath, newPath, scope, walkFiles(scope.root, [...TS_EXTENSIONS]));
}
