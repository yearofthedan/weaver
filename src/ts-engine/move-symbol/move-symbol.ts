import * as path from "node:path";
import type { ImportDeclaration, Project, SourceFile } from "ts-morph";
import { EngineError } from "../../domain/errors.js";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { JS_EXTENSIONS } from "../../utils/extensions.js";
import { mergeNamedImports } from "../imports/merge-named-imports.js";
import { repointReExports } from "../imports/repoint-re-exports.js";
import { persistSourceFile } from "../project/persist-source-file.js";
import type { ProjectHost } from "../project/project-host.js";
import { moveToFile } from "./move-to-file.js";
import { findNonExportedDeclaration } from "./non-exported-declaration.js";
import { SymbolRef } from "./symbol-ref.js";
import { useDestinationNames } from "./use-destination-names.js";

export async function tsMoveSymbol(
  tsCompiler: ProjectHost,
  absSource: string,
  symbolName: string,
  absDest: string,
  scope: WorkspaceScope,
  options?: { force?: boolean },
): Promise<void> {
  const force = options?.force === true;
  const project = tsCompiler.getProjectForFile(absSource);
  project.manipulationSettings.set({ usePrefixAndSuffixTextForRename: true });
  const srcSF = project.getSourceFile(absSource) ?? project.addSourceFileAtPath(absSource);

  const sourceRef = SymbolRef.fromExport(srcSF, symbolName);
  if (!sourceRef.declarationText.trimStart().startsWith("export")) {
    throw new EngineError(
      `Symbol '${symbolName}' in ${absSource} is not a direct export. Re-exports via 'export { }' are not supported.`,
      "NOT_SUPPORTED",
    );
  }

  const dstSF = openDestination(project, absDest, scope);
  const destRef = clearDestinationConflict(dstSF, symbolName, absDest, force);

  removeNamedImports(dstSF, absSource, (name) => name === symbolName);
  if (destRef?.isDirectExport()) destRef.remove();

  try {
    useDestinationNames(sourceRef.statements, importsFrom(srcSF, absDest));
    includeJavaScriptImporters(project, absDest);
    const barrels = repointReExports(srcSF, symbolName, dstSF, scope);
    const moved = moveToFile(project, sourceRef.statements[0], dstSF, scope);
    removeNamedImports(dstSF, absDest, () => true);

    const changed = new Set([...barrels, ...moved]);
    for (const sf of changed) {
      if (sf !== dstSF) mergeNamedImports(sf, importsFrom(sf, absDest));
    }

    for (const sf of new Set([srcSF, dstSF, ...changed])) {
      if (changed.has(sf)) persistSourceFile(sf, scope);
    }
  } finally {
    tsCompiler.invalidateProject(absSource);
  }
}

function includeJavaScriptImporters(project: Project, absDest: string): void {
  if (project.getCompilerOptions().allowJs === true || !holdsJavaScript(project)) return;
  project.compilerOptions.set({ allowJs: true });
  // workaround: TypeScript 6.0.2 reuses a program built without allowJs until its list of files changes; remove when setting the option alone adds the .js files.
  project.createSourceFile(`${absDest}.allow-js.ts`, "", { overwrite: true });
}

function holdsJavaScript(project: Project): boolean {
  return project.getSourceFiles().some((sf) => JS_EXTENSIONS.has(path.extname(sf.getFilePath())));
}

function openDestination(project: Project, absDest: string, scope: WorkspaceScope): SourceFile {
  const destDir = path.dirname(absDest);
  if (!scope.fs.exists(destDir)) {
    scope.fs.mkdir(destDir, { recursive: true });
  }
  if (scope.fs.exists(absDest)) {
    return project.getSourceFile(absDest) ?? project.addSourceFileAtPath(absDest);
  }
  return project.createSourceFile(absDest, "");
}

function clearDestinationConflict(
  dstSF: SourceFile,
  symbolName: string,
  absDest: string,
  force: boolean,
): SymbolRef | null {
  const destRef = findExport(dstSF, symbolName);
  if (destRef !== null) {
    if (!force) {
      throw new EngineError(
        `Symbol '${symbolName}' already exists as an export in ${absDest}. Pass force: true to replace the existing declaration with the source version.`,
        "SYMBOL_EXISTS",
      );
    }
    return destRef;
  }

  const nonExportedConflict = findNonExportedDeclaration(dstSF, symbolName);
  if (nonExportedConflict !== null) {
    if (!force) {
      throw new EngineError(
        `Symbol '${symbolName}' already exists as a non-exported declaration in ${absDest}. Pass force: true to replace it.`,
        "SYMBOL_EXISTS",
      );
    }
    nonExportedConflict.remove();
  }
  return null;
}

function findExport(sourceFile: SourceFile, symbolName: string): SymbolRef | null {
  try {
    return SymbolRef.fromExport(sourceFile, symbolName);
  } catch (err) {
    if (!(err instanceof EngineError) || err.code !== "SYMBOL_NOT_FOUND") {
      throw err;
    }
    return null;
  }
}

function removeNamedImports(
  sourceFile: SourceFile,
  fromFile: string,
  shouldRemove: (name: string) => boolean,
): void {
  for (const decl of importsFrom(sourceFile, fromFile)) {
    const matching = decl.getNamedImports().filter((spec) => shouldRemove(spec.getName()));
    if (matching.length === 0) continue;
    for (const spec of matching) {
      spec.removeAliasWithRename();
      spec.remove();
    }
    if (decl.getNamedImports().length === 0 && decl.getDefaultImport() === undefined) {
      decl.remove();
    }
  }
}

function importsFrom(sourceFile: SourceFile, fromFile: string): ImportDeclaration[] {
  return sourceFile
    .getImportDeclarations()
    .filter((decl) => decl.getModuleSpecifierSourceFile()?.getFilePath() === fromFile);
}
