import type { ImportDeclaration, SourceFile } from "ts-morph";

export function removeImportLines(sourceFile: SourceFile, declarations: ImportDeclaration[]): void {
  const text = sourceFile.getFullText();
  const spans = declarations
    .map((decl) => ({
      start: decl.getStart(),
      length: decl.getWidth() + (/^[ \t]*\r?\n/.exec(text.slice(decl.getEnd()))?.[0].length ?? 0),
    }))
    .sort((a, b) => a.start - b.start);
  sourceFile.applyTextChanges(spans.map((span) => ({ span, newText: "" })));
}
