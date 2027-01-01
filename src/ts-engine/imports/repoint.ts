import * as path from 'node:path';
import type { ExportDeclaration } from 'ts-morph';
import { computeRelativeImportPath, toRelBase } from '../../utils/relative-path.js';

export function repoint(reExport: ExportDeclaration, destFile: string): void {
  const fromFile = reExport.getSourceFile().getFilePath();
  const ending = path.extname(reExport.getModuleSpecifierValue() ?? '');
  const relBase = toRelBase(path.dirname(fromFile), destFile);
  if (/^\.[cm]?tsx?$/.test(ending)) {
    reExport.setModuleSpecifier(`${relBase}${path.extname(destFile)}`);
  } else if (/^\.[cm]?jsx?$/.test(ending)) {
    reExport.setModuleSpecifier(computeRelativeImportPath(fromFile, destFile));
  } else {
    reExport.setModuleSpecifier(relBase);
  }
}
