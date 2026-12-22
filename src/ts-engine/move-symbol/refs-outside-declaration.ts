import { Node, type SourceFile, SyntaxKind } from "ts-morph";

export function hasRefsOutsideDeclaration(srcSF: SourceFile, declStmt: Node): boolean {
  const innerIdentifiers = new Set(declStmt.getDescendantsOfKind(SyntaxKind.Identifier));
  for (const identifier of srcSF.getDescendantsOfKind(SyntaxKind.Identifier)) {
    if (innerIdentifiers.has(identifier)) continue;
    const [resolvedDecl] = identifier.getSymbol()?.getDeclarations() ?? [];
    if (!resolvedDecl) continue;
    const resolvedStmt = Node.isVariableDeclaration(resolvedDecl)
      ? resolvedDecl.getVariableStatement()
      : resolvedDecl;
    if (resolvedStmt === declStmt) return true;
  }
  return false;
}
