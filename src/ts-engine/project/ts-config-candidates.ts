import * as fs from "node:fs";
import * as path from "node:path";
import { ts } from "ts-morph";

const MAX_CONFIG_BYTES = 256 * 1024;
// shortcut: 20 configs is the walk's cap; raise it when a workspace's reference chain needs more than 20 covering candidates.
const MAX_CONFIGS = 20;

export interface TsConfigCandidate {
  path: string;
  options: ts.CompilerOptions;
  fileNames: string[];
}

export type ConfigParseCache = Map<string, ts.ParsedCommandLine | undefined>;

interface CandidateWalk {
  candidates: TsConfigCandidate[];
  deferred: TsConfigCandidate[];
  siblings: Array<{ parsed: ts.ParsedCommandLine; path: string }>;
  visited: Set<string>;
  referenced: string[];
  parses: ConfigParseCache;
}

export function findTsConfigsForFile(
  filePath: string,
  parses: ConfigParseCache = new Map(),
): TsConfigCandidate[] {
  return collectCandidates(path.dirname(path.resolve(filePath)), parses);
}

function collectCandidates(startDir: string, parses: ConfigParseCache): TsConfigCandidate[] {
  const walk: CandidateWalk = {
    candidates: [],
    deferred: [],
    siblings: [],
    visited: new Set(),
    referenced: [],
    parses,
  };
  let dir = startDir;
  for (;;) {
    for (const configPath of configsInFolder(dir)) {
      addCandidate(configPath, walk, path.basename(configPath) === "tsconfig.json", false);
    }
    for (let next = 0; next < walk.referenced.length; next += 1) {
      addCandidate(walk.referenced[next], walk, false, true);
    }
    walk.referenced.length = 0;
    for (const candidate of walk.deferred) walk.candidates.push(candidate);
    walk.deferred.length = 0;
    for (const sibling of walk.siblings) recordCandidate(sibling.parsed, sibling.path, walk);
    walk.siblings.length = 0;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return walk.candidates;
}

function configsInFolder(dir: string): string[] {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const siblings = names
    .filter((name) => name.startsWith("tsconfig") && name.endsWith(".json"))
    .sort();
  const ordered = siblings.filter((name) => name !== "tsconfig.json");
  if (names.includes("tsconfig.json")) ordered.unshift("tsconfig.json");
  return ordered.map((name) => path.join(dir, name));
}

function addCandidate(
  configPath: string,
  walk: CandidateWalk,
  own: boolean,
  reachedByReference: boolean,
): void {
  const resolved = path.resolve(configPath);
  const firstPass = !walk.visited.has(resolved);
  if (firstPass && walk.visited.size >= MAX_CONFIGS) return;
  if (!firstPass && !reachedByReference) return;
  walk.visited.add(resolved);

  const parsed = parseConfigFile(resolved, walk.parses);
  if (!parsed) return;

  if (own || reachedByReference) {
    recordCandidate(parsed, resolved, walk);
  } else if (declaresFilesOrInclude(parsed.raw)) {
    walk.siblings.push({ parsed, path: resolved });
  }

  if (firstPass) {
    for (const reference of parsed.projectReferences ?? []) {
      walk.referenced.push(ts.resolveProjectReferencePath(reference));
    }
  }
}

function recordCandidate(
  parsed: ts.ParsedCommandLine,
  resolved: string,
  walk: CandidateWalk,
): void {
  const known =
    walk.candidates.some((candidate) => candidate.path === resolved) ||
    walk.deferred.some((candidate) => candidate.path === resolved);
  if (known) return;
  const candidate = { path: resolved, options: parsed.options, fileNames: parsed.fileNames };
  const holdsOnlyReferences =
    !declaresFilesOrInclude(parsed.raw) && (parsed.projectReferences?.length ?? 0) > 0;
  if (holdsOnlyReferences) walk.deferred.push(candidate);
  else walk.candidates.push(candidate);
}

function parseConfigFile(
  configPath: string,
  parses: ConfigParseCache,
): ts.ParsedCommandLine | undefined {
  if (parses.has(configPath)) return parses.get(configPath);
  const parsed = ts.getParsedCommandLineOfConfigFile(
    configPath,
    {},
    {
      ...ts.sys,
      readFile: readConfigFile,
      onUnRecoverableConfigFileDiagnostic: () => {},
    },
  );
  parses.set(configPath, parsed);
  return parsed;
}

function readConfigFile(fileName: string): string | undefined {
  if (!fileName.endsWith(".json")) return undefined;
  try {
    const stat = fs.statSync(fileName);
    if (!stat.isFile() || stat.size > MAX_CONFIG_BYTES) return undefined;
    return fs.readFileSync(fileName, "utf8");
  } catch {
    return undefined;
  }
}

function declaresFilesOrInclude(raw: unknown): boolean {
  const json = raw as { files?: unknown; include?: unknown } | undefined;
  return json?.files !== undefined || json?.include !== undefined;
}
