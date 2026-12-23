import { type ImportDeclaration, type Node, type SourceFile, SyntaxKind } from "ts-morph";

export function useDestinationNames(moved: Node[], importsOfDest: ImportDeclaration[]): void {
  const used = new Set(
    moved
      .flatMap((node) => node.getDescendantsOfKind(SyntaxKind.Identifier))
      .map((identifier) => identifier.getText()),
  );
  for (const spec of importsOfDest.flatMap((decl) => decl.getNamedImports())) {
    const name = spec.getName();
    const alias = spec.getAliasNode()?.getText();
    if (alias === undefined || !used.has(alias)) continue;
    if (name === "default" || binds(spec.getSourceFile(), name)) continue;
    spec.removeAliasWithRename();
  }
}

function binds(sourceFile: SourceFile, name: string): boolean {
  return [sourceFile, ...sourceFile.getDescendants()].some(
    (scope) => scope.getLocal(name) !== undefined,
  );
}
