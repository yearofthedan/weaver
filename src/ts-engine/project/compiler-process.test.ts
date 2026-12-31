import * as fs from "node:fs";
import * as path from "node:path";
import { API } from "typescript/sync";
import { describe, expect, vi } from "vitest";
import { fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { CompilerProcess } from "./compiler-process.js";
import { findTsConfigsForFile, type TsConfigCandidate } from "./ts-config-candidates.js";

const CONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ["**/*.ts"] });

interface ProcessChild {
  exitCode: number | null;
  signalCode: string | null;
  kill(signal?: string): boolean;
  once(event: string, listener: () => void): void;
}

// workaround: https://github.com/microsoft/TypeScript/issues/65346 — the sync API keeps its child process private; remove when it exposes the child.
function childOf(api: API): ProcessChild {
  const internals = api as unknown as { client?: { channel?: { child?: ProcessChild } } };
  const child = internals.client?.channel?.child;
  if (!child) throw new Error("the API child process is not reachable");
  return child;
}

function candidateFor(dir: string, file: string, config = "tsconfig.json"): TsConfigCandidate {
  const candidate = findTsConfigsForFile(path.join(dir, file)).find(
    (c) => c.path === path.join(dir, config),
  );
  if (!candidate) throw new Error(`no ${config} candidate for ${file}`);
  return candidate;
}

describe("CompilerProcess", () => {
  test("two configs answer from the new text after one markStale", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, files: ["a.ts"] }),
      "tsconfig.b.json": JSON.stringify({ compilerOptions: { strict: true }, files: ["b.ts"] }),
      "s.ts": "export const n = 1;\n",
      "a.ts": "import { n } from './s';\nexport const x: number = n;\n",
      "b.ts": "import { n } from './s';\nexport const x: number = n;\n",
    });
    const compiler = new CompilerProcess({ cwd: dir });
    const a = candidateFor(dir, "a.ts");
    const b = candidateFor(dir, "b.ts", "tsconfig.b.json");

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, "a.ts")).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(
      compiler.ask(b, (program) =>
        program.getSemanticDiagnostics(path.join(dir, "b.ts")).map((d) => d.code),
      ),
    ).toEqual([]);

    fs.writeFileSync(path.join(dir, "s.ts"), "export const n = 's';\n");
    compiler.markStale();

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, "a.ts")).map((d) => d.code),
      ),
    ).toEqual([2322]);
    expect(
      compiler.ask(b, (program) =>
        program.getSemanticDiagnostics(path.join(dir, "b.ts")).map((d) => d.code),
      ),
    ).toEqual([2322]);

    compiler.stop();
  });

  test("a process killed a moment ago is replaced and the next call answers", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": CONFIG,
      "a.ts": "export const x: number = 1;\n",
    });
    const spawned: ProcessChild[] = [];
    const compiler = new CompilerProcess({
      cwd: dir,
      createApi: () => {
        const api = new API({ cwd: dir });
        spawned.push(childOf(api));
        return api;
      },
    });
    const a = candidateFor(dir, "a.ts");

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, "a.ts")).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(spawned).toHaveLength(1);

    spawned[0].kill("SIGKILL");

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, "a.ts")).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(spawned).toHaveLength(2);

    compiler.stop();
  });

  test("never calls an API whose child has gone, by a check or by stop", () => {
    const made: Array<{
      calls: string[];
      child: { exitCode: number | null; signalCode: string | null; on: () => void };
      api: API;
    }> = [];
    const compiler = new CompilerProcess({
      createApi: () => {
        const calls: string[] = [];
        const child = {
          exitCode: null as number | null,
          signalCode: null as string | null,
          on: () => {},
        };
        const api = {
          client: { channel: { child } },
          parseConfigFile: () => {
            calls.push("parseConfigFile");
            return { fileNames: [], options: {} };
          },
          createProgram: () => {
            calls.push("createProgram");
            return {
              getProgramDiagnostics: () => [],
              getSourceFile: () => ({}),
              getSemanticDiagnostics: () => {
                calls.push("getSemanticDiagnostics");
                return [];
              },
              dispose: () => {},
            };
          },
          close: () => calls.push("close"),
        } as unknown as API;
        made.push({ calls, child, api });
        return api;
      },
    });
    const candidate: TsConfigCandidate = {
      path: "/proj/tsconfig.json",
      options: {},
      fileNames: [],
      useWalkParse: false,
    };
    expect(
      compiler.ask(candidate, (program) =>
        program.getSourceFile("/proj/a.ts") === undefined
          ? null
          : program.getSemanticDiagnostics("/proj/a.ts"),
      ),
    ).toEqual([]);
    expect(made[0].calls).toEqual(["parseConfigFile", "createProgram", "getSemanticDiagnostics"]);

    made[0].child.exitCode = 1;
    made[0].calls.length = 0;

    expect(
      compiler.ask(candidate, (program) =>
        program.getSourceFile("/proj/a.ts") === undefined
          ? null
          : program.getSemanticDiagnostics("/proj/a.ts"),
      ),
    ).toEqual([]);
    expect(made[0].calls).toEqual([]);
    expect(made).toHaveLength(2);

    made[1].child.exitCode = 1;
    made[1].calls.length = 0;

    compiler.stop();
    expect(made[1].calls).toEqual([]);
  });

  test("a binary that cannot run leaves the file unchecked and throws nothing later", async ({
    dir,
    seedInlineFixture,
  }) => {
    const broken = path.join(dir, "not-executable");
    fs.writeFileSync(broken, "x", { mode: 0o644 });
    await seedInlineFixture({ "tsconfig.json": CONFIG, "a.ts": "export const x: number = 1;\n" });
    let closed = 0;
    const uncaught: unknown[] = [];
    const onUncaught = (error: unknown) => uncaught.push(error);
    process.on("uncaughtException", onUncaught);
    try {
      const compiler = new CompilerProcess({
        cwd: dir,
        createApi: () => {
          const api = new API({ cwd: dir, tsserverPath: broken });
          childOf(api).once("close", () => {
            closed += 1;
          });
          return api;
        },
      });

      expect(compiler.ask(candidateFor(dir, "a.ts"), () => "answer")).toBeUndefined();

      await vi.waitFor(() => expect(closed).toBe(2));
      expect(uncaught).toEqual([]);
      compiler.stop();
    } finally {
      process.off("uncaughtException", onUncaught);
    }
  });

  test("two written files under a failing config start two processes, not four", async ({
    dir,
    seedInlineFixture,
  }) => {
    const broken = path.join(dir, "not-executable");
    fs.writeFileSync(broken, "x", { mode: 0o644 });
    await seedInlineFixture({
      "tsconfig.json": CONFIG,
      "a.ts": "export const x: number = 1;\n",
      "b.ts": "export const y: number = 1;\n",
    });
    let starts = 0;
    const compiler = new CompilerProcess({
      cwd: dir,
      createApi: () => {
        starts += 1;
        return new API({ cwd: dir, tsserverPath: broken });
      },
    });

    expect(compiler.ask(candidateFor(dir, "a.ts"), () => "answer")).toBeUndefined();
    expect(compiler.ask(candidateFor(dir, "b.ts"), () => "answer")).toBeUndefined();
    expect(starts).toBe(2);

    compiler.markStale();
    expect(compiler.ask(candidateFor(dir, "a.ts"), () => "answer")).toBeUndefined();
    expect(starts).toBeGreaterThan(2);

    compiler.stop();
  });
});
