import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";

const MAX_CONFIG_BYTES = 256 * 1024;
// shortcut: 20 configs is the walk's cap; raise it when a workspace's reference chain needs more than 20 covering candidates.
const MAX_CONFIGS = 20;

export interface TsConfigCandidate {
  path: string;
  options: ts.CompilerOptions;
  fileNames: string[];
}

export function findTsConfigsForFile(filePath: string): TsConfigCandidate[] {
  return collectCandidates(path.dirname(path.resolve(filePath)));
}

function collectCandidates(startDir: string): TsConfigCandidate[] {
  const candidates: TsConfigCandidate[] = [];
  const deferred: TsConfigCandidate[] = [];
  const visited = new Set<string>();
  const referenced: string[] = [];
  let dir = startDir;
  for (;;) {
    for (const configPath of configsInFolder(dir)) {
      addCandidate(configPath, candidates, deferred, visited, referenced, false);
    }
    for (let next = 0; next < referenced.length; next += 1) {
      addCandidate(referenced[next], candidates, deferred, visited, referenced, true);
    }
    referenced.length = 0;
    for (const candidate of deferred) {
      if (!candidates.some((existing) => existing.path === candidate.path)) {
        candidates.push(candidate);
      }
    }
    deferred.length = 0;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return candidates;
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
  candidates: TsConfigCandidate[],
  deferred: TsConfigCandidate[],
  visited: Set<string>,
  referenced: string[],
  reachedByReference: boolean,
): void {
  const resolved = path.resolve(configPath);
  const firstPass = !visited.has(resolved);
  if (firstPass && visited.size >= MAX_CONFIGS) return;
  if (!firstPass && !reachedByReference) return;
  visited.add(resolved);

  const parsed = parseConfigFile(resolved);
  if (!parsed) return;

  const always = reachedByReference || path.basename(resolved) === "tsconfig.json";
  if (declaresFilesOrInclude(parsed.raw) || always) {
    recordCandidate(parsed, resolved, firstPass, candidates, deferred);
  }
  if (firstPass) {
    for (const reference of parsed.projectReferences ?? []) {
      referenced.push(ts.resolveProjectReferencePath(reference));
    }
  }
}

function recordCandidate(
  parsed: ts.ParsedCommandLine,
  resolved: string,
  firstPass: boolean,
  candidates: TsConfigCandidate[],
  deferred: TsConfigCandidate[],
): void {
  const known =
    candidates.some((candidate) => candidate.path === resolved) ||
    deferred.some((candidate) => candidate.path === resolved);
  if (known) return;
  const candidate = { path: resolved, options: parsed.options, fileNames: parsed.fileNames };
  const holdsOnlyReferences =
    !declaresFilesOrInclude(parsed.raw) && (parsed.projectReferences?.length ?? 0) > 0;
  if (firstPass && holdsOnlyReferences) deferred.push(candidate);
  else candidates.push(candidate);
}

function parseConfigFile(configPath: string): ts.ParsedCommandLine | undefined {
  return ts.getParsedCommandLineOfConfigFile(
    configPath,
    {},
    {
      ...ts.sys,
      readFile: readConfigFile,
      onUnRecoverableConfigFileDiagnostic: () => {},
    },
  );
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
