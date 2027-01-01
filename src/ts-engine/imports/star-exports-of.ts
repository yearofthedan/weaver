import type { ExportDeclaration, SourceFile } from "ts-morph";
import { isPlainStar } from "./plain-star.js";

export function starExportsOf(source: SourceFile): ExportDeclaration[] {
  return source
    .getProject()
    .getSourceFiles()
    .filter((sf) => sf !== source)
    .flatMap((sf) => sf.getExportDeclarations())
    .filter(isPlainStar)
    .filter((decl) => decl.getModuleSpecifierSourceFile() === source);
}
