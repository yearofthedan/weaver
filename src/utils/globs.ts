import { EngineError } from "../domain/errors.js";

const BRACE_EXPANSION_CAP = 256;

const GLOB_SYNTAX_HINT =
  "brace groups like {a,b} are supported; character classes [...], nested braces, and unbalanced braces are not";

function invalidGlob(glob: string, detail: string): EngineError {
  return new EngineError(`Unsupported glob syntax: "${glob}" (${detail})`, "INVALID_GLOB");
}

export function compileGlob(glob: string): (relPath: string) => boolean {
  validateGlob(glob);
  const regexes = expandBraces(glob).map(globToRegex);
  return (relPath: string) => regexes.some((re) => re.test(relPath));
}

function validateGlob(glob: string): void {
  if (glob.includes("[")) throw invalidGlob(glob, GLOB_SYNTAX_HINT);

  let depth = 0;
  for (const ch of glob) {
    if (ch === "{") {
      if (++depth > 1) throw invalidGlob(glob, GLOB_SYNTAX_HINT);
    } else if (ch === "}") {
      if (depth === 0) throw invalidGlob(glob, GLOB_SYNTAX_HINT);
      depth--;
    }
  }
  if (depth !== 0) throw invalidGlob(glob, GLOB_SYNTAX_HINT);
}

function expandBraces(glob: string): string[] {
  const open = glob.indexOf("{");
  if (open === -1) return [glob];

  const close = glob.indexOf("}", open);
  const prefix = glob.slice(0, open);
  const alts = glob.slice(open + 1, close).split(",");

  const suffixExpanded = expandBraces(glob.slice(close + 1));

  if (alts.length * suffixExpanded.length > BRACE_EXPANSION_CAP) {
    throw invalidGlob(glob, `brace expansion exceeds the limit of ${BRACE_EXPANSION_CAP} patterns`);
  }

  const result: string[] = [];
  for (const alt of alts) {
    for (const sfx of suffixExpanded) {
      result.push(`${prefix}${alt}${sfx}`);
    }
  }
  return result;
}

export function globToRegex(pattern: string): RegExp {
  const p = pattern.includes("/") ? pattern : `**/${pattern}`;

  const parts = p.split("**");

  const escapePart = (part: string) =>
    part
      .replace(/[.+^${}()|[\]\\]/g, String.raw`\$&`)
      .replace(/\*/g, "[^/]*")
      .replace(/\?/g, "[^/]");

  let reStr = escapePart(parts[0]);

  for (let i = 1; i < parts.length; i++) {
    const left = reStr;
    const right = escapePart(parts[i]);

    const leftEndsSlash = left.endsWith("/");
    const rightStartsSlash = right.startsWith("/");

    if (leftEndsSlash && rightStartsSlash) {
      reStr = `${left.slice(0, -1)}(/.*)?/${right.slice(1)}`;
    } else if (!leftEndsSlash && rightStartsSlash) {
      reStr = `${left}(.*/)?${right.slice(1)}`;
    } else if (leftEndsSlash && !rightStartsSlash) {
      reStr = `${left.slice(0, -1)}(/.*)?${right}`;
    } else {
      reStr = `${left}.*${right}`;
    }
  }

  return new RegExp(`^${reStr}$`);
}
