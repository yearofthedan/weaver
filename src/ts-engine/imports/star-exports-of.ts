import type { ExportDeclaration, SourceFile } from "ts-morph";

export function starExportsOf(source: SourceFile): ExportDeclaration[] {
  return source
    .getProject()
    .getSourceFiles()
    .filter((sf) => sf !== source)
    .flatMap((sf) => sf.getExportDeclarations())
    .filter((decl) => !decl.hasNamedExports())
    .filter((decl) => decl.getNamespaceExport() === undefined)
    .filter((decl) => decl.getModuleSpecifierSourceFile() === source);
}
