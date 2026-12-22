import type { FileTextEdit } from "../../operations/engine.js";

export function mergeFileEdits(editSets: FileTextEdit[][]): FileTextEdit[] {
  const byFile = new Map<
    string,
    Map<string, { span: { start: number; length: number }; newText: string }>
  >();

  for (const { fileName, textChanges } of editSets.flat()) {
    let seen = byFile.get(fileName);
    if (!seen) {
      seen = new Map();
      byFile.set(fileName, seen);
    }
    for (const change of textChanges) {
      const key = `${change.span.start}:${change.span.length}:${change.newText}`;
      seen.set(key, change);
    }
  }

  return Array.from(byFile.entries()).map(([fileName, seen]) => ({
    fileName,
    textChanges: Array.from(seen.values()),
  }));
}
