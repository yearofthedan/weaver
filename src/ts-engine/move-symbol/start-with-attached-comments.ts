import type { Node } from "ts-morph";

const FILE_DIRECTIVE = /^(\/\*!|\/\/\/\s*<|\/\/\/?\s*@ts-(no)?check\b)/;

export function startWithAttachedComments(statement: Node): number {
  const text = statement.getSourceFile().getFullText();
  const comments = statement.getLeadingCommentRanges();
  const lastDirective = comments
    .map((comment) => FILE_DIRECTIVE.test(comment.getText()))
    .lastIndexOf(true);
  return comments
    .slice(lastDirective + 1)
    .reduceRight(
      (start, comment) =>
        /\n\s*\n/.test(text.slice(comment.getEnd(), start)) ? start : comment.getPos(),
      statement.getStart(),
    );
}
