import { type ExportDeclaration, type SourceFile, SyntaxKind } from "ts-morph";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { matchNewLine } from "../project/match-new-line.js";
import { repoint } from "./repoint.js";
import { starExportsOf } from "./star-exports-of.js";

export function forwardThroughStarBarrels(
  source: SourceFile,
  symbolName: string,
  dest: SourceFile,
  scope: WorkspaceScope,
  typeOnly: boolean,
): SourceFile[] {
  const changed: SourceFile[] = [];
  if (symbolName === "default") return changed;
  const stars = starExportsOf(source);
  const barrels = [...new Set(stars.map((star) => star.getSourceFile()))];
  for (const barrel of barrels) {
    const starsOfBarrel = stars.filter((star) => star.getSourceFile() === barrel);
    const value = !typeOnly && starsOfBarrel.some((star) => !star.isTypeOnly());
    if (stillExports(barrel, symbolName, value)) continue;
    if (!scope.contains(barrel.getFilePath())) {
      scope.recordSkipped(barrel.getFilePath());
      continue;
    }
    const star = starsOfBarrel.find((each) => each.isTypeOnly() !== value) ?? starsOfBarrel[0];
    addForward(star, symbolName, dest, value);
    changed.push(barrel);
  }
  return changed;
}

function stillExports(barrel: SourceFile, symbolName: string, value: boolean): boolean {
  const declarations = barrel.getExportedDeclarations().get(symbolName);
  if (declarations === undefined) return false;
  if (!value) return true;
  return (
    declarations.some((declaration) => declaration.getSourceFile() === barrel) ||
    barrel.getExportDeclarations().some((decl) => reExportsAsValue(decl, symbolName))
  );
}

function reExportsAsValue(decl: ExportDeclaration, symbolName: string): boolean {
  if (decl.isTypeOnly()) return false;
  const named = decl.getNamedExports();
  if (named.length > 0) return named.some((spec) => spec.getName() === symbolName);
  return decl.getModuleSpecifierSourceFile()?.getExportedDeclarations().has(symbolName) ?? false;
}

function addForward(
  star: ExportDeclaration,
  symbolName: string,
  dest: SourceFile,
  value: boolean,
): void {
  const barrel = star.getSourceFile();
  const index = star.getChildIndex();
  const end = star.getEnd();
  const text = star.getText();
  const clause = !value && !star.isTypeOnly() ? `type { ${symbolName} }` : `{ ${symbolName} }`;
  matchNewLine(barrel);
  barrel.insertStatements(index + 1, text);
  const forward = star.getNextSiblingIfKindOrThrow(SyntaxKind.ExportDeclaration);
  forward.getFirstChildByKindOrThrow(SyntaxKind.AsteriskToken).replaceWithText(clause);
  repoint(forward, dest.getFilePath());
  keepTrailingComment(end, forward);
}

function keepTrailingComment(starEnd: number, forward: ExportDeclaration): void {
  const barrel = forward.getSourceFile();
  const fullText = barrel.getFullText();
  const [comment] = forward.getTrailingCommentRanges();
  if (comment === undefined) return;
  const text = fullText.slice(comment.getPos(), comment.getEnd());
  barrel.removeText(fullText.slice(0, comment.getPos()).trimEnd().length, comment.getEnd());
  barrel.insertText(starEnd, ` ${text}`);
}
