import * as path from "node:path";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { FileSystem } from "../../ports/filesystem.js";
import { TS_EXTENSIONS } from "../../utils/extensions.js";
import { walkRecursive } from "../../utils/file-walk.js";
import type { ProjectHost } from "../project/project-host.js";
import { relocate } from "../relocate/relocate.js";

/**
 * Full moveDirectory workflow for TypeScript/JavaScript projects.
 *
 * Loads the directory's source files into the project, relocates them as one
 * move, and records every file now under `newPath` (source and non-source)
 * in scope.
 *
 * Precondition: `oldPath` must exist and be a valid directory.
 */
export async function tsMoveDirectory(
  engine: ProjectHost,
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
): Promise<{ filesMoved: string[] }> {
  const absOld = path.resolve(oldPath);
  const absNew = path.resolve(newPath);
  const project = engine.getProjectForDirectory(absOld);

  const sourceFiles = enumerateSourceFiles(absOld, scope.fs);
  for (const filePath of sourceFiles) {
    if (!project.getSourceFile(filePath)) {
      project.addSourceFileAtPath(filePath);
    }
  }

  const files = sourceFiles.map((oldFilePath) => ({
    oldPath: oldFilePath,
    newPath: path.join(absNew, path.relative(absOld, oldFilePath)),
  }));
  await relocate(engine, absOld, absNew, files, scope);

  // Enumerate all files now at absNew (source + non-source, skipping SKIP_DIRS)
  const filesMoved: string[] = [];
  for (const newFilePath of walkRecursive(absNew, scope.fs)) {
    scope.recordModified(newFilePath);
    filesMoved.push(newFilePath);
  }

  return { filesMoved };
}

/**
 * Deliberately walks recursively rather than via `walkFiles`, which would drop
 * gitignored files: a generated-but-ignored source file inside the moved
 * directory still imports its neighbours, and those imports still need
 * rewriting. Untracked files are not the difference — `git ls-files --others`
 * reports those either way.
 */
function enumerateSourceFiles(dir: string, fs: FileSystem): string[] {
  return walkRecursive(dir, fs).filter((f) => TS_EXTENSIONS.has(path.extname(f)));
}
