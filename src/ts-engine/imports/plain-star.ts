import type { ExportDeclaration } from "ts-morph";

export function isPlainStar(decl: ExportDeclaration): boolean {
  return !decl.hasNamedExports() && decl.getNamespaceExport() === undefined;
}
