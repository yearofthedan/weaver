import * as path from "node:path";
import safeRegex from "safe-regex2";
import { EngineError } from "../domain/errors.js";
import { isSensitiveFile } from "../domain/security.js";
import type { WorkspaceScope } from "../domain/workspace-scope.js";
import { walkWorkspaceFiles } from "../utils/file-walk.js";
import type { ReplaceTextResult, TextEdit } from "./types.js";

/**
 * Replace text across workspace files. Two modes:
 *
 * **Pattern mode** (`pattern` + `replacement`): applies a regex replace-all
 * across all files in the workspace, optionally filtered by `glob` and
 * `excludeGlob`. `replacement` may use `$1`, `$2`, etc. for capture group
 * backreferences.
 *
 * **Surgical mode** (`edits` array): applies each `{file, line, col, oldText,
 * newText}` edit atomically. `oldText` is verified at the given position before
 * writing — throws `TEXT_MISMATCH` if it doesn't match.
 *
 * Both modes enforce the workspace boundary and skip sensitive files.
 */
export async function replaceText(
  scope: WorkspaceScope,
  opts: {
    pattern?: string;
    replacement?: string;
    glob?: string;
    excludeGlob?: string;
    edits?: TextEdit[];
  },
): Promise<ReplaceTextResult> {
  const { pattern, replacement, glob, excludeGlob, edits } = opts;

  if (edits !== undefined) {
    return applySurgicalEdits(scope, edits);
  }

  if (pattern !== undefined && replacement !== undefined) {
    return applyPatternReplace(scope, pattern, replacement, glob, excludeGlob);
  }

  // Zod's refine() in ReplaceTextArgsSchema catches this at the protocol boundary;
  // this guard is a second line of defence for callers that bypass the schema (e.g. tests).
  throw new EngineError(
    "replaceText requires either 'pattern'+'replacement' or 'edits'",
    "VALIDATION_ERROR",
  );
}

// ─── Pattern mode ────────────────────────────────────────────────────────────

function applyPatternReplace(
  scope: WorkspaceScope,
  pattern: string,
  replacement: string,
  glob?: string,
  excludeGlob?: string,
): ReplaceTextResult {
  let re: RegExp;
  try {
    re = new RegExp(pattern, "g");
  } catch {
    throw new EngineError(`Invalid regex pattern: ${pattern}`, "PARSE_ERROR");
  }
  if (!safeRegex(re)) {
    throw new EngineError(
      `Pattern rejected: potential ReDoS (catastrophic backtracking): ${pattern}`,
      "REDOS",
    );
  }

  const files = walkWorkspaceFiles(scope.root, { glob, excludeGlob, fs: scope.fs });
  let replacementCount = 0;

  for (const filePath of files) {
    // Symlinks in git-tracked files can resolve outside the workspace —
    // scope.contains() re-checks via realpathSync to catch this case.
    // Untestable without a real symlink escaping the workspace root, so this
    // branch has no unit test and its mutant is an accepted survivor.
    if (!scope.contains(filePath)) continue;
    if (isSensitiveFile(filePath)) continue;

    let content: string;
    try {
      content = scope.fs.readFile(filePath);
    } catch {
      scope.recordSkipped(filePath);
      continue;
    }

    // Count matches first (resets lastIndex after). A global-flag match()
    // returns either null or a non-empty array — never an empty array.
    // Skipping early here is an optimisation, not a correctness guard: a
    // null-hits file always round-trips through replace() unchanged, so the
    // `updated !== content` check below would catch it anyway — that makes
    // this branch's mutant an accepted, behaviourally equivalent survivor.
    re.lastIndex = 0;
    const hits = content.match(re);
    if (!hits) continue;

    // String-form replacement preserves $1, $2, etc. backreferences
    re.lastIndex = 0;
    const updated = content.replace(re, replacement);

    if (updated !== content) {
      scope.writeFile(filePath, updated);
      replacementCount += hits.length;
    }
  }

  return { filesModified: scope.modified, replacementCount };
}

// ─── Surgical mode ────────────────────────────────────────────────────────────

function groupEditsByFile(scope: WorkspaceScope, edits: TextEdit[]): Map<string, TextEdit[]> {
  const byFile = new Map<string, TextEdit[]>();

  for (const edit of edits) {
    const abs = path.resolve(scope.root, edit.file);
    if (!scope.contains(abs)) {
      throw new EngineError(`file is outside the workspace: ${edit.file}`, "WORKSPACE_VIOLATION");
    }
    if (isSensitiveFile(abs)) {
      throw new EngineError(
        `file is sensitive and cannot be modified: ${edit.file}`,
        "SENSITIVE_FILE",
      );
    }

    const resolved = { ...edit, file: abs };
    const group = byFile.get(abs);
    if (group) {
      group.push(resolved);
    } else {
      byFile.set(abs, [resolved]);
    }
  }

  return byFile;
}

function applyEditsLastToFirst(filePath: string, original: string, fileEdits: TextEdit[]): string {
  const lines = original.split("\n");
  const sorted = [...fileEdits].sort((a, b) => {
    if (b.line !== a.line) return b.line - a.line;
    return b.col - a.col;
  });

  let content = original;
  for (const edit of sorted) {
    const lineIdx = edit.line - 1;
    if (lineIdx < 0 || lineIdx >= lines.length) {
      throw new EngineError(`Line ${edit.line} is out of range in ${filePath}`, "TEXT_MISMATCH");
    }
    const offset =
      lines.slice(0, lineIdx).reduce((sum, l) => sum + l.length + 1, 0) + (edit.col - 1);
    const actual = content.slice(offset, offset + edit.oldText.length);
    if (actual !== edit.oldText) {
      throw new EngineError(
        `Text mismatch at ${filePath}:${edit.line}:${edit.col} — expected "${edit.oldText}", found "${actual}"`,
        "TEXT_MISMATCH",
      );
    }
    content = content.slice(0, offset) + edit.newText + content.slice(offset + edit.oldText.length);
  }
  return content;
}

function applySurgicalEdits(scope: WorkspaceScope, edits: TextEdit[]): ReplaceTextResult {
  const byFile = groupEditsByFile(scope, edits);

  const writes: [string, string][] = [];
  for (const [filePath, fileEdits] of byFile) {
    const updated = applyEditsLastToFirst(filePath, scope.fs.readFile(filePath), fileEdits);
    writes.push([filePath, updated]);
  }

  for (const [filePath, content] of writes) {
    scope.writeFile(filePath, content);
  }

  return { filesModified: scope.modified, replacementCount: edits.length };
}
