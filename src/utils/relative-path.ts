import * as path from "node:path";

export function toRelBase(fromDir: string, absPath: string): string {
  const stripped = absPath.replace(/\.(ts|tsx|mts|cts)$/, "");
  const r = path.relative(fromDir, stripped);
  return r.startsWith(".") ? r : `./${r}`;
}

export function computeRelativeImportPath(fromFile: string, toFile: string): string {
  let rel = path
    .relative(path.dirname(fromFile), toFile)
    .replace(/\.(ts|tsx|jsx)$/, ".js")
    .replace(/\.mts$/, ".mjs")
    .replace(/\.cts$/, ".cjs");
  rel = rel.replace(/\\/g, "/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel;
}
