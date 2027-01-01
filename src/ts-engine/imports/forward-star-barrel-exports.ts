import * as path from 'node:path';
import { type ExportDeclaration, Node, type SourceFile, SyntaxKind } from 'ts-morph';
import type { WorkspaceScope } from '../../domain/workspace-scope.js';
import { JS_EXTENSIONS } from '../../utils/extensions.js';
import { matchNewLine } from '../project/match-new-line.js';
import { isPlainStar } from './plain-star.js';
import { repoint } from './repoint.js';
import { starExportsOf } from './star-exports-of.js';

export function forwardThroughStarBarrels(
  source: SourceFile,
  symbolName: string,
  dest: SourceFile,
  scope: WorkspaceScope,
  typeOnly: boolean,
): SourceFile[] {
  const changed: SourceFile[] = [];
  if (symbolName === 'default') return changed;
  if (source.getSymbol()?.getExport(symbolName) !== undefined) return changed;
  const stars = starExportsOf(source);
  const barrels = [...new Set(stars.map((star) => star.getSourceFile()))];
  for (const barrel of barrels) {
    const starsOfBarrel = stars.filter((star) => star.getSourceFile() === barrel);
    const value = !typeOnly && starsOfBarrel.some((star) => !star.isTypeOnly());
    if (barrel.getSymbol()?.getExport(symbolName) !== undefined) continue;
    if (reachesMovedDeclaration(barrel, symbolName, value, dest, new Set())) continue;
    if (!scope.contains(barrel.getFilePath())) {
      scope.recordSkipped(barrel.getFilePath());
      continue;
    }
    if (!value && JS_EXTENSIONS.has(path.extname(barrel.getFilePath()))) continue;
    const star = starsOfBarrel.find((each) => each.isTypeOnly() !== value) ?? starsOfBarrel[0];
    addForward(star, symbolName, dest, value);
    changed.push(barrel);
  }
  return changed;
}

function reachesMovedDeclaration(
  file: SourceFile,
  symbolName: string,
  value: boolean,
  dest: SourceFile,
  seen: Set<SourceFile>,
): boolean {
  const moduleSymbol = file.getSymbol();
  const own = moduleSymbol?.getExport(symbolName);
  if (own !== undefined) {
    const asValue = moduleSymbol?.getTypeAtLocation(file).getProperty(symbolName) !== undefined;
    const target = own.isAlias() ? (own.getAliasedSymbol() ?? own) : own;
    return (
      (!value || asValue) &&
      target
        .getDeclarations()
        .some((decl) => decl.getSourceFile() === dest && !Node.isSourceFile(decl))
    );
  }
  if (seen.has(file)) return false;
  seen.add(file);
  return file
    .getExportDeclarations()
    .filter(isPlainStar)
    .filter((decl) => !value || !decl.isTypeOnly())
    .some((decl) => {
      const target = decl.getModuleSpecifierSourceFile();
      return target !== undefined && reachesMovedDeclaration(target, symbolName, value, dest, seen);
    });
}

function addForward(
  star: ExportDeclaration,
  symbolName: string,
  dest: SourceFile,
  value: boolean,
): void {
  const barrel = star.getSourceFile();
  const text = star.getText();
  const clause = !value && !star.isTypeOnly() ? `type { ${symbolName} }` : `{ ${symbolName} }`;
  const after = star.getTrailingCommentRanges().at(-1)?.getEnd() ?? star.getEnd();
  matchNewLine(barrel);
  const newLine = barrel.getProject().manipulationSettings.getNewLineKindAsString();
  barrel.insertText(after, `${newLine}${text}`);
  const forward = barrel.getExportDeclarationOrThrow(
    (decl) => decl.getStart() === after + newLine.length,
  );
  forward.getFirstChildByKindOrThrow(SyntaxKind.AsteriskToken).replaceWithText(clause);
  repoint(forward, dest.getFilePath());
}
