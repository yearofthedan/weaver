import type { Node } from "ts-morph";

export function startWithAttachedComments(statement: Node): number {
  const text = statement.getSourceFile().getFullText();
  return statement
    .getLeadingCommentRanges()
    .reduceRight(
      (start, comment) =>
        /\n\s*\n/.test(text.slice(comment.getEnd(), start)) ? start : comment.getPos(),
      statement.getStart(),
    );
}
