import { isUtf8 } from 'node:buffer';
import * as path from 'node:path';
import safeRegex from 'safe-regex2';
import { EngineError } from '../domain/errors.js';
import type { WorkspaceScope } from '../domain/workspace-scope.js';
import { walkWorkspaceFiles } from '../utils/file-walk.js';
import { readTextFile } from './read-text-file.js';
import type { ReplaceTextResult, TextEdit } from './types.js';

const UNPAIRED_SURROGATE = /\p{Surrogate}/u;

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

  throw new EngineError(
    "replaceText requires either 'pattern'+'replacement' or 'edits'",
    'VALIDATION_ERROR',
  );
}

function applyPatternReplace(
  scope: WorkspaceScope,
  pattern: string,
  replacement: string,
  glob?: string,
  excludeGlob?: string,
): ReplaceTextResult {
  let re: RegExp;
  try {
    re = new RegExp(pattern, 'g');
  } catch {
    throw new EngineError(`Invalid regex pattern: ${pattern}`, 'PARSE_ERROR');
  }
  if (!safeRegex(re)) {
    throw new EngineError(
      `Pattern rejected: potential ReDoS (catastrophic backtracking): ${pattern}`,
      'REDOS',
    );
  }

  const files = walkWorkspaceFiles(scope.root, { glob, excludeGlob, fs: scope.fs });
  let replacementCount = 0;

  for (const filePath of files) {
    if (!scope.contains(filePath)) continue;
    if (scope.isSensitive(filePath)) continue;

    const content = readTextFile(scope, filePath);
    if (content === null) continue;

    re.lastIndex = 0;
    const hits = content.match(re);
    if (!hits) continue;

    re.lastIndex = 0;
    const updated = content.replace(re, replacement);

    if (updated === content) continue;

    if (UNPAIRED_SURROGATE.test(updated)) {
      scope.recordSkipped(filePath);
      continue;
    }

    scope.writeFile(filePath, updated);
    replacementCount += hits.length;
  }

  return { filesModified: scope.modified, filesSkipped: scope.skipped, replacementCount };
}

function groupEditsByFile(scope: WorkspaceScope, edits: TextEdit[]): Map<string, TextEdit[]> {
  const byFile = new Map<string, TextEdit[]>();

  for (const edit of edits) {
    const abs = path.resolve(scope.root, edit.file);
    if (!scope.contains(abs)) {
      throw new EngineError(`file is outside the workspace: ${edit.file}`, 'WORKSPACE_VIOLATION');
    }
    if (scope.isSensitive(abs)) {
      throw new EngineError(
        `file is sensitive and cannot be modified: ${edit.file}`,
        'SENSITIVE_FILE',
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
  const lines = original.split('\n');
  const sorted = [...fileEdits].sort((a, b) => {
    if (b.line !== a.line) return b.line - a.line;
    return b.col - a.col;
  });

  let content = original;
  for (const edit of sorted) {
    const lineIdx = edit.line - 1;
    if (lineIdx < 0 || lineIdx >= lines.length) {
      throw new EngineError(`Line ${edit.line} is out of range in ${filePath}`, 'TEXT_MISMATCH');
    }
    const offset =
      lines.slice(0, lineIdx).reduce((sum, l) => sum + l.length + 1, 0) + (edit.col - 1);
    const actual = content.slice(offset, offset + edit.oldText.length);
    if (actual !== edit.oldText) {
      throw new EngineError(
        `Text mismatch at ${filePath}:${edit.line}:${edit.col} — expected "${edit.oldText}", found "${actual}"`,
        'TEXT_MISMATCH',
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
    const bytes = scope.fs.readBytes(filePath);
    if (!isUtf8(bytes)) {
      throw new EngineError(
        `file is not valid UTF-8 and cannot be edited: ${filePath}`,
        'NOT_SUPPORTED',
      );
    }
    const updated = applyEditsLastToFirst(filePath, bytes.toString('utf8'), fileEdits);
    if (UNPAIRED_SURROGATE.test(updated)) {
      throw new EngineError(
        `the edit would leave an unpaired surrogate in: ${filePath}`,
        'NOT_SUPPORTED',
      );
    }
    writes.push([filePath, updated]);
  }

  for (const [filePath, content] of writes) {
    scope.writeFile(filePath, content);
  }

  return {
    filesModified: scope.modified,
    filesSkipped: scope.skipped,
    replacementCount: edits.length,
  };
}
