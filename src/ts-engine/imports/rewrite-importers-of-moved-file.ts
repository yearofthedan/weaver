import * as path from "node:path";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { FileSystem } from "../../ports/filesystem.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { JS_EXTENSIONS, JS_TS_PAIRS } from "../../utils/extensions.js";
import { toRelBase } from "../../utils/relative-path.js";
import { createThrowawaySourceFile } from "./throwaway-project.js";

const nodeFs = new NodeFileSystem();

export function isCoexistingJsFile(specifier: string, fromDir: string, fs: FileSystem): boolean {
  if (!JS_EXTENSIONS.has(path.extname(specifier))) return false;
  return fs.exists(path.resolve(fromDir, specifier));
}

// workaround: typescript 6.0.3 repoints `./x.js` at a moved `x.ts` even when a real `x.js` stays beside it; remove when getEditsForFileRename leaves that specifier alone.
export function isCoexistingJsFileEdit(fileName: string, start: number, length: number): boolean {
  let content: string;
  try {
    content = nodeFs.readFile(fileName);
  } catch {
    return false;
  }
  return isCoexistingJsFile(content.slice(start, start + length), path.dirname(fileName), nodeFs);
}

export function rewriteSpecifier(
  specifier: string,
  relOldBase: string,
  relNewBase: string,
  fromDir: string,
  scope: WorkspaceScope,
): string | null {
  if (specifier === relOldBase) return relNewBase;

  for (const [jsExt, tsExt] of JS_TS_PAIRS) {
    if (specifier === relOldBase + jsExt) {
      if (isCoexistingJsFile(specifier, fromDir, scope.fs)) return null;
      return relNewBase + jsExt;
    }
    if (specifier === relOldBase + tsExt) return relNewBase + tsExt;
  }

  return null;
}

export function rewriteImportersOfMovedFile(
  oldPath: string,
  newPath: string,
  scope: WorkspaceScope,
  candidateFiles: string[],
): void {
  const alreadyModified = new Set(scope.modified);

  for (const filePath of candidateFiles) {
    if (alreadyModified.has(filePath)) continue;
    if (!scope.contains(filePath)) {
      scope.recordSkipped(filePath);
      continue;
    }

    const fromDir = path.dirname(filePath);
    const relOldBase = toRelBase(fromDir, oldPath);
    const relNewBase = toRelBase(fromDir, newPath);

    const raw = scope.fs.readFile(filePath);
    const sf = createThrowawaySourceFile(filePath, raw);
    let hasChanges = false;

    for (const decl of [...sf.getImportDeclarations(), ...sf.getExportDeclarations()]) {
      const specifier = decl.getModuleSpecifierValue();
      if (specifier === undefined) continue;
      const replacement = rewriteSpecifier(specifier, relOldBase, relNewBase, fromDir, scope);
      if (replacement !== null) {
        decl.setModuleSpecifier(replacement);
        hasChanges = true;
      }
    }

    if (!hasChanges) continue;

    scope.writeFile(filePath, sf.getFullText());
  }
}
