import { type Node, SyntaxKind, type ts } from "ts-morph";
import { createThrowawaySourceFile } from "../imports/throwaway-project.js";
import { startWithAttachedComments } from "./start-with-attached-comments.js";

export function keepDeclarationVerbatim(
  edits: ts.FileTextChanges[],
  statement: Node,
  destFile: string,
): { edits: ts.FileTextChanges[]; declarationText: string } {
  const source = statement.getSourceFile();
  const statementStart = statement.getStart();
  const start = startWithAttachedComments(statement);
  let declarationText = "";

  const removeWithoutHeader = (change: ts.TextChange): ts.TextChange => {
    const end = change.span.start + change.span.length;
    if (change.span.start > statementStart || end <= statementStart) return change;
    declarationText = source.getFullText().slice(start, end).trim();
    return { ...change, span: { start, length: end - start } };
  };

  const adjusted = edits.map((edit) => {
    if (edit.fileName === source.getFilePath()) {
      return { ...edit, textChanges: edit.textChanges.map(removeWithoutHeader) };
    }
    if (edit.fileName === destFile) {
      return { ...edit, textChanges: edit.textChanges.filter((c) => !insertsDeclaration(c)) };
    }
    return edit;
  });
  return { edits: adjusted, declarationText };
}

function insertsDeclaration({ span, newText }: ts.TextChange): boolean {
  if (span.length > 0) return false;
  const inserted = createThrowawaySourceFile("inserted.tsx", newText);
  return inserted.getFirstDescendantByKind(SyntaxKind.ExportKeyword) !== undefined;
}
