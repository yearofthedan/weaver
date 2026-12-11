import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { Engine, FileTextEdit } from "../../operations/engine.js";
import { applyTextEdits } from "../../utils/text-utils.js";

/**
 * Apply an array of file text edits produced by `getEditsForFileRename`.
 * Files outside the workspace boundary are recorded as skipped.
 * Files inside the boundary are written via scope.
 */
export function applyRenameEdits(
  compiler: Pick<Engine, "readFile">,
  edits: FileTextEdit[],
  scope: WorkspaceScope,
): void {
  for (const edit of edits) {
    if (!scope.contains(edit.fileName)) {
      scope.recordSkipped(edit.fileName);
      continue;
    }
    const original = compiler.readFile(edit.fileName);
    const updated = applyTextEdits(original, edit.textChanges);
    scope.writeFile(edit.fileName, updated);
  }
}
