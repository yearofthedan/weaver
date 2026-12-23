import { type Identifier, type ImportDeclaration, type SourceFile, SyntaxKind, ts } from "ts-morph";
import { removeImportLines } from "../imports/remove-import-lines.js";

export function settleModuleBindings(
  destination: SourceFile,
  carriedImports: string[],
  declarationStart: number,
): void {
  const imports = destination.getImportDeclarations();
  const carried = imports.filter((decl) => carriedImports.includes(decl.getText()));
  const own = imports.filter((decl) => !carried.includes(decl));
  const seen = new Set(own.flatMap(bindingKeys));

  const emptied: ImportDeclaration[] = [];
  for (const decl of carried) {
    const keys = bindingKeys(decl);
    const repeated = keys.filter((key) => seen.has(key));
    for (const key of keys) seen.add(key);
    if (repeated.length === 0) continue;
    if (repeated.length === keys.length && decl.getNamedImports().length === 0) {
      emptied.push(decl);
    } else if (repeated.some((key) => key.startsWith("default"))) {
      decl.removeDefaultImport();
    } else {
      decl.removeNamespaceImport();
    }
  }

  const valueNames = namesUsedAsValues(destination, declarationStart);
  // workaround: TypeScript 6.0.2 writes a carried namespace or `export =` import as `import type` even for a value use; remove when it keeps both as value imports.
  for (const decl of imports.filter((decl) => decl.isTypeOnly())) {
    if (moduleNames(decl).some((name) => valueNames.includes(name))) decl.setIsTypeOnly(false);
  }
  removeImportLines(destination, emptied);
}

function bindingKeys(decl: ImportDeclaration): string[] {
  const file = decl.getModuleSpecifierSourceFile();
  const module =
    file && !file.isDeclarationFile() ? file.getFilePath() : decl.getModuleSpecifierValue();
  const defaultImport = decl.getDefaultImport();
  const namespace = decl.getNamespaceImport();
  return [
    ...(defaultImport ? [`default ${defaultImport.getText()} ${module}`] : []),
    ...(namespace ? [`namespace ${namespace.getText()} ${module}`] : []),
  ];
}

function moduleNames(decl: ImportDeclaration): string[] {
  return [decl.getNamespaceImport(), decl.getDefaultImport()].flatMap(
    (name) => name?.getText() ?? [],
  );
}

function namesUsedAsValues(sourceFile: SourceFile, from: number): string[] {
  return sourceFile
    .getDescendantsOfKind(SyntaxKind.Identifier)
    .filter((identifier) => identifier.getStart() >= from && isValueUse(identifier))
    .map((identifier) => identifier.getText());
}

function isValueUse(identifier: Identifier): boolean {
  return ![identifier, ...identifier.getAncestors()].some((node) =>
    ts.isPartOfTypeNode(node.compilerNode),
  );
}
