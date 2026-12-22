import type { ImportDeclaration } from "ts-morph";

export function mergeNamedImports(declarations: ImportDeclaration[]): void {
  const withNames = declarations.filter((decl) => decl.getNamedImports().length > 0);
  mergeIntoLast(withNames.filter((decl) => decl.isTypeOnly()));
  mergeIntoLast(withNames.filter((decl) => !decl.isTypeOnly()));
}

function mergeIntoLast(declarations: ImportDeclaration[]): void {
  const [last, ...earlier] = [...declarations].reverse();
  for (const duplicate of earlier.filter((decl) => !decl.getDefaultImport())) {
    last.insertNamedImports(
      0,
      duplicate.getNamedImports().map((spec) => spec.getStructure()),
    );
    duplicate.remove();
  }
}
