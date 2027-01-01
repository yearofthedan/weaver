import { NewLineKind, type SourceFile } from 'ts-morph';

export function matchNewLine(sourceFile: SourceFile): void {
  sourceFile.getProject().manipulationSettings.set({
    newLineKind: sourceFile.getFullText().includes('\r\n')
      ? NewLineKind.CarriageReturnLineFeed
      : NewLineKind.LineFeed,
  });
}
