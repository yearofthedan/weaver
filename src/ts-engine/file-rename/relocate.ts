import * as path from "node:path";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { FileTextEdit } from "../../operations/engine.js";
import type { ProjectHost } from "../project/project-host.js";
import { tsAfterFileRename } from "./after-file-rename.js";
import { applyRenameEdits } from "./apply-rename-edits.js";
import { getEditsForFileRename } from "./edits-for-file-rename.js";
import { mergeFileEdits } from "./merge-file-edits.js";

/**
 * Physically renames `from` to `to` — a file or a directory — and rewrites the
 * imports that the move breaks. `sourceFiles` are the source files that move
 * with it, at their old paths: `[from]` for a file, every source file under it
 * for a directory.
 *
 * Every import edit is computed before anything moves, because the language
 * service reads the files at their old paths. Edits that target files under a
 * moved directory are dropped: the language service sees each file's rename on
 * its own, so it would rewrite intra-directory specifiers that stay valid when
 * the directory moves as one. A moved file itself is not under `from`, so a
 * single file keeps the edits to its own imports. After the rename, each moved
 * file's project entry is updated and a fallback scan rewrites what the
 * language service missed.
 */
export async function relocate(
  host: ProjectHost,
  scope: WorkspaceScope,
  from: string,
  to: string,
  sourceFiles: string[],
): Promise<void> {
  const mappings = sourceFiles.map((oldPath) => ({
    oldPath,
    newPath: path.join(to, path.relative(from, oldPath)),
  }));

  const editSets: FileTextEdit[][] = [];
  for (const { oldPath, newPath } of mappings) {
    editSets.push(await getEditsForFileRename(host, oldPath, newPath));
  }
  const edits = mergeFileEdits(editSets).filter((e) => !e.fileName.startsWith(from + path.sep));
  applyRenameEdits(host, edits, scope);

  scope.fs.mkdir(path.dirname(to), { recursive: true });
  scope.fs.rename(from, to);

  for (const { oldPath, newPath } of mappings) {
    await tsAfterFileRename(host, oldPath, newPath, scope);
  }
}
