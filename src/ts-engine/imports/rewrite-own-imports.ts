import * as path from "node:path";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { JS_TS_PAIRS } from "../../utils/extensions.js";
import { createThrowawaySourceFile } from "./throwaway-project.js";

const RESOLVABLE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"];

function resolvedFromDirExists(fromDir: string, specifier: string, scope: WorkspaceScope): boolean {
  const base = path.resolve(fromDir, specifier);
  if (scope.fs.exists(base)) return true;
  for (const ext of RESOLVABLE_EXTENSIONS) {
    if (scope.fs.exists(base + ext)) return true;
  }
  const specExt = path.extname(specifier);
  for (const [jsExt, tsExt] of JS_TS_PAIRS) {
    if (specExt === jsExt) {
      const tsBase = base.slice(0, -jsExt.length) + tsExt;
      if (scope.fs.exists(tsBase)) return true;
    }
  }
  return false;
}

export function rewriteMovedFileOwnImports(
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
): void {
  if (scope.modified.includes(newPath)) return;
  if (scope.modified.includes(oldPath)) return;
  if (!scope.fs.exists(newPath)) return;

  const content = scope.fs.readFile(newPath);
  const oldDir = path.dirname(oldPath);
  const newDir = path.dirname(newPath);

  const sf = createThrowawaySourceFile(newPath, content);
  let hasChanges = false;

  for (const decl of [...sf.getImportDeclarations(), ...sf.getExportDeclarations()]) {
    const specifier = decl.getModuleSpecifierValue();
    if (!specifier?.startsWith(".")) continue;

    if (resolvedFromDirExists(newDir, specifier, scope)) continue;

    const resolvedAbsolute = path.resolve(oldDir, specifier);
    let newSpecifier = path.relative(newDir, resolvedAbsolute);
    newSpecifier = newSpecifier.replace(/\\/g, "/");
    if (!newSpecifier.startsWith(".")) newSpecifier = `./${newSpecifier}`;

    if (newSpecifier !== specifier) {
      decl.setModuleSpecifier(newSpecifier);
      hasChanges = true;
    }
  }

  if (hasChanges) {
    scope.writeFile(newPath, sf.getFullText());
  }
}
