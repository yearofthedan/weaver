import * as path from "node:path";
import { Node, type Project, type SourceFile } from "ts-morph";
import { EngineError } from "../../domain/errors.js";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { computeRelativeImportPath } from "../../utils/relative-path.js";
import { ImportRewriter } from "../imports/import-rewriter.js";
import { collectTransitiveImports, type TransitiveImport } from "../imports/transitive-imports.js";
import { persistSourceFile, splitLeadingBom } from "../project/persist-source-file.js";
import type { ProjectHost } from "../project/project-host.js";
import { findNonExportedDeclaration } from "./non-exported-declaration.js";
import { hasRefsOutsideDeclaration } from "./refs-outside-declaration.js";
import { SymbolRef } from "./symbol-ref.js";

/**
 * Perform all compiler work for a named-symbol move: symbol lookup, destination
 * preparation, importer rewriting, AST surgery, dirty-file tracking, and saving.
 *
 * Called by `TsMorphEngine.moveSymbol`; not intended for direct use by operations.
 */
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

  // Resolving the import needs the source's export, so this runs before the source loses it.
  removeImportsOfMovedSymbol(dstSF, absSource, symbolName);

  // Collect importer paths before any mutations so AST references remain valid.
  const importerPaths = project
    .getSourceFiles()
    .map((sf) => sf.getFilePath() as string)
    .filter((fp) => fp !== absSource && fp !== absDest);

  // Resolve AST node before removal — needed for identifier walks below.
  const declStmt = resolveDeclarationStatement(srcSF, symbolName);
  const sourceHasRemainingRefs = declStmt !== null && hasRefsOutsideDeclaration(srcSF, declStmt);
  const transitiveImports = declStmt !== null ? collectTransitiveImports(srcSF, declStmt) : [];

  sourceRef.remove();
  destRef?.remove();

  const existingText = dstSF.getText().trimEnd();
  const parts = importLinesMissingFromDest(dstSF, absDest, transitiveImports);
  if (existingText.length > 0) parts.push(existingText);
  parts.push(sourceRef.declarationText);
  dstSF.replaceWithText(`${parts.join("\n\n")}\n`);

  for (const sf of [srcSF, dstSF]) {
    const fp = sf.getFilePath() as string;
    if (scope.contains(fp)) {
      persistSourceFile(sf, scope);
    } else {
      scope.recordSkipped(fp);
    }
  }

  if (sourceHasRemainingRefs && scope.contains(absSource)) {
    importMovedSymbolInSource(absSource, symbolName, absDest, scope);
  }

  // ImportRewriter reads from disk (files already saved above) and writes back via scope.
  new ImportRewriter().rewrite(importerPaths, symbolName, absSource, absDest, scope);

  tsCompiler.invalidateProject(absSource);
}

/** The destination's source file, with its directory created and the file loaded from disk when it exists. */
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

/**
 * Refuses a move onto a declaration of the same name unless `force` is set. With `force`, a
 * non-exported declaration is removed here; an exported one is returned for the caller to
 * remove once the source's AST has been read.
 */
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

/** One import line for each of `transitiveImports` whose module the destination does not already import. */
function importLinesMissingFromDest(
  dstSF: SourceFile,
  absDest: string,
  transitiveImports: TransitiveImport[],
): string[] {
  const rewriter = new ImportRewriter();
  return transitiveImports
    .filter(
      (imp) =>
        !dstSF
          .getImportDeclarations()
          .some((id) =>
            rewriter.matchesDestSpecifier(
              id.getModuleSpecifierValue(),
              absDest,
              imp.resolvedAbsPath,
            ),
          ),
    )
    .map((imp) => {
      const specifier = computeRelativeImportPath(absDest, imp.resolvedAbsPath);
      const names = imp.namedImports
        .map((n) => (n.alias ? `${n.name} as ${n.alias}` : n.name))
        .join(", ");
      return `import { ${names} } from "${specifier}";`;
    });
}

/** Imports the moved symbol back into the source, for the references left behind there. */
function importMovedSymbolInSource(
  absSource: string,
  symbolName: string,
  absDest: string,
  scope: WorkspaceScope,
): void {
  const relPath = computeRelativeImportPath(absSource, absDest);
  const { bom, body } = splitLeadingBom(scope.fs.readFile(absSource));
  scope.writeFile(absSource, `${bom}import { ${symbolName} } from "${relPath}";\n${body}`);
}

/**
 * Remove `dstSF`'s imports of `symbolName` from `absSource`. Once the declaration moves
 * into `dstSF`, they point at a module that no longer exports it. An aliased import's uses
 * are renamed back to `symbolName` first, and a declaration left with no bindings is removed.
 */
function removeImportsOfMovedSymbol(
  dstSF: SourceFile,
  absSource: string,
  symbolName: string,
): void {
  for (const decl of dstSF.getImportDeclarations()) {
    if (decl.getModuleSpecifierSourceFile()?.getFilePath() !== absSource) continue;
    const matching = decl.getNamedImports().filter((spec) => spec.getName() === symbolName);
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

export function resolveDeclarationStatement(srcSF: SourceFile, symbolName: string): Node | null {
  const rawDecl = srcSF.getExportedDeclarations().get(symbolName)?.[0];
  if (!rawDecl) return null;
  if (Node.isVariableDeclaration(rawDecl)) {
    return rawDecl.getVariableStatement() ?? null;
  }
  return rawDecl;
}
