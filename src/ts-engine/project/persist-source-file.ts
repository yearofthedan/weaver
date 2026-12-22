import type { SourceFile } from "ts-morph";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";

const BOM = "\uFEFF";

export function splitLeadingBom(text: string): { bom: string; body: string } {
  return text.startsWith(BOM)
    ? { bom: BOM, body: text.slice(BOM.length) }
    : { bom: "", body: text };
}

export function persistSourceFile(sf: SourceFile, scope: WorkspaceScope): void {
  const filePath = sf.getFilePath() as string;
  // workaround: ts-morph 28.0.0 exposes no way to ask a SourceFile whether it was read with a BOM, and save() re-adds one; remove when ts-morph exposes it.
  const hadBom = scope.fs.exists(filePath) && scope.fs.readFile(filePath).startsWith(BOM);
  const text = sf.getFullText();
  scope.writeFile(filePath, hadBom ? `${BOM}${text}` : text);
}
