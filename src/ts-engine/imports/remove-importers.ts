import type {
  ExportDeclaration,
  ImportDeclaration,
  SourceFile as TsMorphSourceFile,
} from "ts-morph";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { persistSourceFile } from "../project/persist-source-file.js";
import type { ProjectHost } from "../project/project-host.js";

export async function tsRemoveImportersOf(
  compiler: ProjectHost,
  targetFile: string,
  scope: WorkspaceScope,
): Promise<number> {
  return removeInProjectImporters(compiler, targetFile, scope);
}

async function removeInProjectImporters(
  compiler: ProjectHost,
  targetFile: string,
  scope: WorkspaceScope,
): Promise<number> {
  const project = compiler.getProjectForFile(targetFile);
  if (!project.getSourceFile(targetFile)) {
    project.addSourceFileAtPath(targetFile);
  }

  let removed = 0;

  for (const sf of project.getSourceFiles()) {
    const filePath = sf.getFilePath() as string;
    if (filePath === targetFile) continue;

    const hasRefs =
      sf
        .getImportDeclarations()
        .some((d) => d.getModuleSpecifierSourceFile()?.getFilePath() === targetFile) ||
      sf
        .getExportDeclarations()
        .some((d) => d.getModuleSpecifierSourceFile()?.getFilePath() === targetFile);

    if (!hasRefs) continue;

    if (!scope.contains(filePath)) {
      scope.recordSkipped(filePath);
      continue;
    }

    removed += removeMatchingDeclarations(
      sf,
      (decl) => decl.getModuleSpecifierSourceFile()?.getFilePath() === targetFile,
    );

    scope.recordModified(filePath);
  }

  for (const sf of project.getSourceFiles()) {
    const filePath = sf.getFilePath() as string;
    if (!sf.isSaved() && scope.contains(filePath)) {
      persistSourceFile(sf, scope);
    }
  }

  return removed;
}

function removeMatchingDeclarations(
  sf: TsMorphSourceFile,
  predicate: (decl: ImportDeclaration | ExportDeclaration) => boolean,
): number {
  let removed = 0;
  let found = true;
  while (found) {
    found = false;
    for (const decl of [...sf.getImportDeclarations(), ...sf.getExportDeclarations()]) {
      if (predicate(decl)) {
        decl.remove();
        removed++;
        found = true;
        break;
      }
    }
  }
  return removed;
}
