import { type ExportDeclaration, type SourceFile, SyntaxKind } from 'ts-morph';
import type { WorkspaceScope } from '../../domain/workspace-scope.js';
import { matchNewLine } from '../project/match-new-line.js';
import { repoint } from './repoint.js';

export function repointReExports(
  source: SourceFile,
  symbolName: string,
  dest: SourceFile,
  scope: WorkspaceScope,
): SourceFile[] {
  const reExports = source
    .getProject()
    .getSourceFiles()
    .filter((sf) => sf !== dest)
    .flatMap((sf) => sf.getExportDeclarations())
    .filter((decl) => reExportedNames(decl).includes(symbolName))
    .filter((decl) => decl.getModuleSpecifierSourceFile() === source);

  const changed: SourceFile[] = [];
  for (const reExport of reExports) {
    const barrel = reExport.getSourceFile();
    if (scope.contains(barrel.getFilePath())) {
      repoint(splitOff(reExport, symbolName), dest.getFilePath());
      changed.push(barrel);
    } else {
      scope.recordSkipped(barrel.getFilePath());
    }
  }
  return changed;
}

function reExportedNames(decl: ExportDeclaration): string[] {
  return decl.getNamedExports().map((spec) => spec.getName());
}

function splitOff(reExport: ExportDeclaration, symbolName: string): ExportDeclaration {
  if (reExportedNames(reExport).every((name) => name === symbolName)) return reExport;

  const barrel = reExport.getSourceFile();
  matchNewLine(barrel);
  barrel.insertStatements(reExport.getChildIndex() + 1, reExport.getText());
  const split = reExport.getNextSiblingIfKindOrThrow(SyntaxKind.ExportDeclaration);
  removeNames(reExport, (name) => name === symbolName);
  removeNames(split, (name) => name !== symbolName);
  return split;
}

function removeNames(decl: ExportDeclaration, shouldRemove: (name: string) => boolean): void {
  for (const spec of decl.getNamedExports()) {
    if (shouldRemove(spec.getName())) spec.remove();
  }
}
