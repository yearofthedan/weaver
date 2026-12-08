import { type Identifier, type Node, type SourceFile, SyntaxKind } from "ts-morph";

export interface TransitiveImport {
  namedImports: Array<{ name: string; alias?: string }>;
  resolvedAbsPath: string;
}

type ImportMeta = { originalName: string; aliasText: string | undefined; importedPath: string };

/**
 * Walk the identifiers in `declStmt` and return named imports from `srcSF` that
 * the declaration depends on. Skips locally-defined identifiers and TypeScript
 * built-in lib files. Preserves import aliases.
 */
export function collectTransitiveImports(srcSF: SourceFile, declStmt: Node): TransitiveImport[] {
  const srcFilePath = srcSF.getFilePath();
  const localNameToImport = indexNamedImports(srcSF);
  const result = new Map<string, TransitiveImport>();

  for (const identifier of declStmt.getDescendantsOfKind(SyntaxKind.Identifier)) {
    const importMeta = importBehind(identifier, srcFilePath, localNameToImport);
    if (importMeta) addNamedImport(result, importMeta);
  }

  return Array.from(result.values());
}

/**
 * Maps each local name `srcSF` imports to its import, so the identifier loop is
 * O(identifiers) rather than O(identifiers × imports).
 */
function indexNamedImports(srcSF: SourceFile): Map<string, ImportMeta> {
  const localNameToImport = new Map<string, ImportMeta>();
  for (const importDecl of srcSF.getImportDeclarations()) {
    const importedSF = importDecl.getModuleSpecifierSourceFile();
    if (!importedSF) continue;
    const importedPath = importedSF.getFilePath() as string;
    for (const ni of importDecl.getNamedImports()) {
      const localName = ni.getAliasNode()?.getText() ?? ni.getName();
      localNameToImport.set(localName, {
        originalName: ni.getName(),
        aliasText: ni.getAliasNode()?.getText(),
        importedPath,
      });
    }
  }
  return localNameToImport;
}

/**
 * The import that brings `identifier` into the source file, or `undefined` when
 * it is declared locally, comes from a TypeScript lib file, or is not imported by name.
 */
function importBehind(
  identifier: Identifier,
  srcFilePath: string,
  localNameToImport: Map<string, ImportMeta>,
): ImportMeta | undefined {
  const sym = identifier.getSymbol();
  if (!sym) return undefined;
  // getAliasedSymbol() is required: for type imports, getSymbol() resolves to
  // the ImportSpecifier in this file, not the declaration in the imported file.
  const resolvedSym = sym.getAliasedSymbol() ?? sym;
  const decls = resolvedSym.getDeclarations();
  if (!decls || decls.length === 0) return undefined;
  const resolvedDecl = decls[0];
  if (!resolvedDecl) return undefined;
  const resolvedPath = resolvedDecl.getSourceFile().getFilePath() as string;

  if (resolvedPath === srcFilePath) return undefined;
  if (
    resolvedPath.includes("/typescript/lib/") ||
    resolvedPath.includes("node_modules/typescript/lib")
  )
    return undefined;

  const importMeta = localNameToImport.get(identifier.getText());
  if (!importMeta || importMeta.importedPath !== resolvedPath) return undefined;
  return importMeta;
}

function addNamedImport(result: Map<string, TransitiveImport>, importMeta: ImportMeta): void {
  const { originalName, aliasText, importedPath } = importMeta;
  const namedImportEntry =
    aliasText && aliasText !== originalName
      ? { name: originalName, alias: aliasText }
      : { name: originalName };

  if (!result.has(importedPath)) {
    result.set(importedPath, { namedImports: [namedImportEntry], resolvedAbsPath: importedPath });
  } else {
    const existing = result.get(importedPath);
    if (existing && !existing.namedImports.some((ni) => ni.name === namedImportEntry.name)) {
      existing.namedImports.push(namedImportEntry);
    }
  }
}
