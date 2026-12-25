import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { createSelfWriteState } from "../adapters/daemon/freshness/self-write-state.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import type { TsMorphEngine } from "../ts-engine/engine.js";

export { FIXTURES, type FixtureName, fixtureTest } from "./fixtures/fixtures.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, "../..");

export function readFile(dir: string, relative: string): string {
  return fs.readFileSync(path.join(dir, relative), "utf8");
}

export function fileExists(dir: string, relative: string): boolean {
  return fs.existsSync(path.join(dir, relative));
}

export function makeDaemonScope(
  dir: string,
  engine: Pick<TsMorphEngine, "evictDiagnosticParse">,
): WorkspaceScope {
  const state = createSelfWriteState(new NodeFileSystem(), (p) => engine.evictDiagnosticParse(p));
  return new WorkspaceScope(dir, state.fileSystem);
}
