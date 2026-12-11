import type { FileTextEdit } from "../../operations/engine.js";
import { isCoexistingJsFileEdit } from "../imports/rewrite-importers-of-moved-file.js";
import type { ProjectHost } from "../project/project-host.js";

/**
 * Ask the TypeScript language service what import-specifier edits are needed
 * when `oldPath` is renamed to `newPath`.
 *
 * Uses the cached project so the in-memory graph reflects previous moves
 * within the same session — rebuilding from scratch would lose knowledge of
 * files moved in earlier calls and cause ENOENT.
 *
 * Paths are passed to the LS without symlink resolution: ts-morph stores
 * source files under the *unresolved* path the OS hands back (e.g.
 * `/var/folders/…` on macOS, not `/private/var/folders/…`). Resolving via
 * `realpathSync` would produce a path the LS cannot match to any known
 * source file, returning zero edits.
 */
export async function getEditsForFileRename(
  host: ProjectHost,
  oldPath: string,
  newPath: string,
): Promise<FileTextEdit[]> {
  const project = host.getProjectForFile(oldPath);
  if (!project.getSourceFile(oldPath)) {
    project.addSourceFileAtPath(oldPath);
  }

  const ls = project.getLanguageService().compilerObject;
  const edits = ls.getEditsForFileRename(oldPath, newPath, {}, {});

  return edits
    .filter((e) => e.textChanges.length > 0)
    .map((e) => ({
      fileName: e.fileName,
      textChanges: e.textChanges
        .filter((c) => !isCoexistingJsFileEdit(e.fileName, c.span.start, c.span.length))
        .map((c) => ({
          span: { start: c.span.start, length: c.span.length },
          newText: c.newText,
        })),
    }))
    .filter((e) => e.textChanges.length > 0);
}
