import { type ExportDeclaration, type SourceFile, SyntaxKind } from "ts-morph";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { matchNewLine } from "../project/match-new-line.js";
import { repoint } from "./repoint.js";

export function forwardThroughStarBarrels(
  stars: ExportDeclaration[],
  symbolName: string,
  dest: SourceFile,
  scope: WorkspaceScope,
  typeOnly: boolean,
): SourceFile[] {
  const changed: SourceFile[] = [];
  if (symbolName === "default") return changed;
  for (const star of stars) {
    const barrel = star.getSourceFile();
    if (barrel.getExportedDeclarations().has(symbolName)) continue;
    if (!scope.contains(barrel.getFilePath())) {
      scope.recordSkipped(barrel.getFilePath());
      continue;
    }
    addForward(star, symbolName, dest, typeOnly);
    changed.push(barrel);
  }
  return changed;
}

function addForward(
  star: ExportDeclaration,
  symbolName: string,
  dest: SourceFile,
  typeOnly: boolean,
): void {
  const barrel = star.getSourceFile();
  const text = star.getText();
  const clause = typeOnly && !star.isTypeOnly() ? `type { ${symbolName} }` : `{ ${symbolName} }`;
  matchNewLine(barrel);
  barrel.insertStatements(star.getChildIndex() + 1, text);
  const forward = star.getNextSiblingIfKindOrThrow(SyntaxKind.ExportDeclaration);
  forward.getFirstChildByKindOrThrow(SyntaxKind.AsteriskToken).replaceWithText(clause);
  repoint(forward, dest.getFilePath());
}
