import * as path from "node:path";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { ProjectHost } from "../project/project-host.js";
import { tsAfterFileRename } from "./after-file-rename.js";
import { applyRenameEdits } from "./apply-rename-edits.js";
import { getEditsForFileRename } from "./edits-for-file-rename.js";
import { mergeFileEdits } from "./merge-file-edits.js";

export async function relocate(
  host: ProjectHost,
  from: string,
  to: string,
  files: readonly { oldPath: string; newPath: string }[],
  scope: WorkspaceScope,
): Promise<void> {
  const editSets = [];
  for (const { oldPath, newPath } of files) {
    editSets.push(await getEditsForFileRename(host, oldPath, newPath));
  }
  const external = mergeFileEdits(editSets).filter((e) => !e.fileName.startsWith(from + path.sep));
  applyRenameEdits(host, external, scope);

  const destDir = scope.fs.resolve(to, "..");
  if (!scope.fs.exists(destDir)) {
    scope.fs.mkdir(destDir, { recursive: true });
  }
  scope.fs.rename(from, to);

  for (const { oldPath, newPath } of files) {
    await tsAfterFileRename(host, oldPath, newPath, scope);
  }
}
