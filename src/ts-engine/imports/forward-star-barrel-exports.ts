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
    if (exportsTheName(barrel, symbolName, value, new Set())) continue;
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

function exportsTheName(
  file: SourceFile,
  symbolName: string,
  value: boolean,
  seen: Set<SourceFile>,
): boolean {
  if (file.getSymbol()?.getExport(symbolName) !== undefined) return true;
  if (seen.has(file)) return false;
  seen.add(file);
  return file
    .getExportDeclarations()
    .filter((decl) => !decl.hasNamedExports() && decl.getNamespaceExport() === undefined)
    .filter((decl) => !value || !decl.isTypeOnly())
    .some((decl) => {
      const target = decl.getModuleSpecifierSourceFile();
      return target !== undefined && exportsTheName(target, symbolName, value, seen);
    });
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
  const comments = forward.getTrailingCommentRanges();
  const first = comments[0];
  const last = comments[comments.length - 1];
  if (first === undefined || last === undefined) return;
  const text = fullText.slice(first.getPos(), last.getEnd());
  barrel.removeText(fullText.slice(0, first.getPos()).trimEnd().length, last.getEnd());
  barrel.insertText(starEnd, ` ${text}`);
}
