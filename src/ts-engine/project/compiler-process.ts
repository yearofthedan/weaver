import { API, type Program, type RawCompilerOptions } from "typescript/sync";
import { tsConfigCacheKey } from "../../utils/ts-project.js";
import type { TsConfigCandidate } from "./ts-config-candidates.js";

const REMOVED_OPTION_CODES = new Set([5102, 5108]);

interface ProcessChild {
  exitCode: number | null;
  signalCode: string | null;
  on(event: "error", listener: (error: Error) => void): void;
}

export interface CompilerProcessOptions {
  cwd?: string;
  createApi?: () => API;
}

function hasGone(child: ProcessChild | undefined): boolean {
  return child !== undefined && (child.exitCode !== null || child.signalCode !== null);
}

export class CompilerProcess {
  private readonly options: CompilerProcessOptions;
  private api: API | undefined;
  private child: ProcessChild | undefined;
  private programs = new Map<string, { program: Program | null; generation: number }>();
  private generation = 0;
  private failed = new Set<string>();

  constructor(options: CompilerProcessOptions = {}) {
    this.options = options;
  }

  ask<T>(candidate: TsConfigCandidate, query: (program: Program) => T): T | undefined {
    const key = tsConfigCacheKey(candidate.path);
    if (this.failed.has(key)) return undefined;
    try {
      return this.run(candidate, key, query);
    } catch {
      this.drop();
    }
    try {
      return this.run(candidate, key, query);
    } catch {
      this.drop();
      this.failed.add(key);
      return undefined;
    }
  }

  markStale(): void {
    this.generation += 1;
    this.failed.clear();
  }

  stop(): void {
    if (!hasGone(this.child)) {
      for (const { program } of this.programs.values()) {
        try {
          program?.dispose();
        } catch {}
      }
    }
    this.programs.clear();
    this.failed.clear();
    this.drop();
  }

  private run<T>(
    candidate: TsConfigCandidate,
    key: string,
    query: (program: Program) => T,
  ): T | undefined {
    if (hasGone(this.child)) this.drop();
    const program = this.programFor(candidate, key);
    return program ? query(program) : undefined;
  }

  private programFor(candidate: TsConfigCandidate, key: string): Program | null {
    const entry = this.programs.get(key);
    if (entry && entry.generation === this.generation) return entry.program;
    const api = this.start();
    const parsed = candidate.useWalkParse ? undefined : api.parseConfigFile(candidate.path);
    const options = parsed ? parsed.options : (candidate.options as RawCompilerOptions);
    const program = api.createProgram(parsed?.fileNames ?? candidate.fileNames, options);
    const removed = program.getProgramDiagnostics().some((d) => REMOVED_OPTION_CODES.has(d.code));
    if (removed) program.dispose();
    this.programs.set(key, { program: removed ? null : program, generation: this.generation });
    try {
      entry?.program?.dispose();
    } catch {}
    return removed ? null : program;
  }

  private start(): API {
    if (!this.api) {
      const api = this.options.createApi?.() ?? new API({ cwd: this.options.cwd ?? process.cwd() });
      // workaround: https://github.com/microsoft/TypeScript/issues/65346 — the sync API reports nothing when its tsc --api child exits.
      const internals = api as unknown as { client?: { channel?: { child?: ProcessChild } } };
      const child = internals.client?.channel?.child;
      this.api = api;
      this.child = child;
      child?.on("error", () => {
        if (this.child === child) this.drop();
      });
    }
    return this.api;
  }

  private drop(): void {
    const api = this.api;
    const child = this.child;
    this.api = undefined;
    this.child = undefined;
    this.programs.clear();
    if (!api) return;
    if (hasGone(child)) return;
    try {
      api.close();
    } catch {}
  }
}
