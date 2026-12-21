import safeRegex from "safe-regex2";
import { EngineError } from "../domain/errors.js";
import { isSensitiveFile } from "../domain/security.js";
import type { WorkspaceScope } from "../domain/workspace-scope.js";
import { walkWorkspaceFiles } from "../utils/file-walk.js";
import type { SearchMatch, SearchTextResult } from "./types.js";

const DEFAULT_MAX_RESULTS = 500;

function compilePattern(pattern: string): RegExp {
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
  return re;
}

function readSearchableFile(scope: WorkspaceScope, filePath: string): string | null {
  if (!scope.contains(filePath)) {
    scope.recordSkipped(filePath);
    return null;
  }
  if (isSensitiveFile(filePath)) return null;

  let content: string;
  try {
    content = scope.fs.readFile(filePath);
  } catch {
    scope.recordSkipped(filePath);
    return null;
  }
  return content.slice(0, 512).includes("\0") ? null : content;
}

function appendMatchesInText(
  matches: SearchMatch[],
  filePath: string,
  content: string,
  re: RegExp,
  context: number,
  maxResults: number,
): boolean {
  const lines = content.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const lineText = lines[lineIdx];
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    // biome-ignore lint/suspicious/noAssignInExpressions: standard regex loop idiom
    while ((m = re.exec(lineText)) !== null) {
      const match: SearchMatch = {
        file: filePath,
        line: lineIdx + 1,
        col: m.index + 1,
        matchText: m[0],
      };

      if (context > 0) {
        match.surroundingText = lines
          .slice(Math.max(0, lineIdx - context), lineIdx + context + 1)
          .join("\n");
      }

      matches.push(match);

      if (matches.length >= maxResults) return true;

      if (m[0].length === 0) re.lastIndex++;
    }
  }

  return false;
}

/**
 * Search for a regex pattern across all text files in the workspace.
 *
 * @param pattern - ECMAScript regex pattern string
 * @param scope - workspace scope used to resolve the root and read file content
 * @param opts.glob - optional glob to restrict which files are searched
 * @param opts.excludeGlob - optional glob of files to exclude, applied after `glob`
 * @param opts.context - lines of context before and after each match (like grep -C)
 * @param opts.maxResults - cap on total matches returned (default 500)
 */
export async function searchText(
  pattern: string,
  scope: WorkspaceScope,
  opts: { glob?: string; excludeGlob?: string; context?: number; maxResults?: number } = {},
): Promise<SearchTextResult> {
  const { glob, excludeGlob, context = 0, maxResults = DEFAULT_MAX_RESULTS } = opts;

  const re = compilePattern(pattern);
  const files = walkWorkspaceFiles(scope.root, { glob, excludeGlob, fs: scope.fs });
  const matches: SearchMatch[] = [];
  let truncated = false;

  for (const filePath of files) {
    const content = readSearchableFile(scope, filePath);
    if (content === null) continue;

    if (appendMatchesInText(matches, filePath, content, re, context, maxResults)) {
      truncated = true;
      break;
    }
  }

  return { matches, truncated, filesSkipped: scope.skipped };
}
