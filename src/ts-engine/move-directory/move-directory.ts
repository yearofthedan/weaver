import * as path from "node:path";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { FileSystem } from "../../ports/filesystem.js";
import { TS_EXTENSIONS } from "../../utils/extensions.js";
import { walkRecursive } from "../../utils/file-walk.js";
import type { ProjectHost } from "../project/project-host.js";
import { relocate } from "../relocate/relocate.js";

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

  const filesMoved: string[] = [];
  for (const newFilePath of walkRecursive(absNew, scope.fs)) {
    scope.recordModified(newFilePath);
    filesMoved.push(newFilePath);
  }

  return { filesMoved };
}

function enumerateSourceFiles(dir: string, fs: FileSystem): string[] {
  return walkRecursive(dir, fs).filter((f) => TS_EXTENSIONS.has(path.extname(f)));
}
