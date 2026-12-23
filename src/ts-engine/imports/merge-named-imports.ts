import type { ImportDeclaration, SourceFile } from "ts-morph";
import { removeImportLines } from "./remove-import-lines.js";

export function mergeNamedImports(sourceFile: SourceFile, declarations: ImportDeclaration[]): void {
  const withNames = declarations.filter((decl) => decl.getNamedImports().length > 0);
  removeImportLines(sourceFile, [
    ...mergeIntoFirst(withNames.filter((decl) => decl.isTypeOnly())),
    ...mergeIntoFirst(withNames.filter((decl) => !decl.isTypeOnly())),
  ]);
}

function mergeIntoFirst([first, ...later]: ImportDeclaration[]): ImportDeclaration[] {
  return later.filter((duplicate) => {
    const defaultImport = duplicate.getDefaultImport()?.getText();
    if (defaultImport !== undefined) {
      if (first.getDefaultImport()) return false;
      first.setDefaultImport(defaultImport);
    }
    first.addNamedImports(duplicate.getNamedImports().map((spec) => spec.getStructure()));
    return true;
  });
}
