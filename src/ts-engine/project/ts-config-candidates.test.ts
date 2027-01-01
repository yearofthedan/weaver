import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { findTsConfigsForFile } from "./ts-config-candidates.js";

describe("findTsConfigsForFile", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ts-config-candidates-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function write(relPath: string, content: string): string {
    const full = path.join(tmpDir, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, "utf8");
    return full;
  }

  function pathsFor(relPath: string): string[] {
    return findTsConfigsForFile(path.join(tmpDir, relPath)).map((candidate) => candidate.path);
  }

  it("orders candidates nearest folder first, tsconfig.json before its declaring siblings", () => {
    const rootConfig = write("tsconfig.json", JSON.stringify({ include: ["src/**/*.ts"] }));
    const testConfig = write(
      "tsconfig.test.json",
      JSON.stringify({ include: ["src/**/*.test.ts"] }),
    );
    const srcConfig = write("src/tsconfig.json", JSON.stringify({ include: ["**/*.ts"] }));
    const file = write("src/deep/f.ts", "export const f = 1;\n");

    const candidates = findTsConfigsForFile(file);

    expect(candidates.map((candidate) => candidate.path)).toEqual([
      srcConfig,
      rootConfig,
      testConfig,
    ]);
    expect(candidates[0].fileNames).toContain(file);
  });

  it("treats a bare tsconfig.json as a candidate", () => {
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({ compilerOptions: { strict: true } }),
    );
    const file = write("src/a.ts", "export const a: number = 1;\n");

    const candidates = findTsConfigsForFile(file);

    expect(candidates.map((candidate) => candidate.path)).toEqual([rootConfig]);
    expect(candidates[0].fileNames).toContain(file);
  });

  it("skips another sibling that declares neither files nor include", () => {
    write("tsconfig.base.json", JSON.stringify({ compilerOptions: { strict: false } }));
    const testConfig = write("tsconfig.test.json", JSON.stringify({ include: ["test/**/*.ts"] }));
    write("test/a.test.ts", "export const a = 1;\n");

    expect(pathsFor("test/a.test.ts")).toEqual([testConfig]);
  });

  it("takes a sibling config that declares files rather than include", () => {
    const appConfig = write("tsconfig.app.json", JSON.stringify({ files: ["src/a.ts"] }));
    write("src/a.ts", "export const a = 1;\n");

    expect(pathsFor("src/a.ts")).toEqual([appConfig]);
  });

  it("keeps a config that only points at other configs, after the configs it references", () => {
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({ references: [{ path: "./tsconfig.app.json" }] }),
    );
    const appConfig = write("tsconfig.app.json", JSON.stringify({ include: ["src/**/*.ts"] }));
    write("src/a.ts", "export const a: number = 1;\n");

    expect(pathsFor("src/a.ts")).toEqual([appConfig, rootConfig]);
  });

  it("pulls in a config a candidate references, transitively", () => {
    const rootConfig = write("tsconfig.json", JSON.stringify({ references: [{ path: "./a" }] }));
    const aConfig = write(
      "a/tsconfig.json",
      JSON.stringify({ include: ["**/*.ts"], references: [{ path: "../b" }] }),
    );
    const bConfig = write("b/tsconfig.json", JSON.stringify({ include: ["**/*.ts"] }));
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([aConfig, bConfig, rootConfig]);
  });

  it("terminates on a reference cycle", () => {
    const aConfig = write(
      "a/tsconfig.json",
      JSON.stringify({ include: ["**/*.ts"], references: [{ path: "../b" }] }),
    );
    const bConfig = write(
      "b/tsconfig.json",
      JSON.stringify({ include: ["**/*.ts"], references: [{ path: "../a" }] }),
    );
    write("a/f.ts", "export const f = 1;\n");

    expect(pathsFor("a/f.ts")).toEqual([aConfig, bConfig]);
  });

  it("adds a config reached twice only once", () => {
    const rootConfig = write("tsconfig.json", JSON.stringify({ references: [{ path: "./b" }] }));
    const bConfig = write(
      "b/tsconfig.json",
      JSON.stringify({ include: ["**/*.ts"], references: [{ path: "../tsconfig.json" }] }),
    );
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([bConfig, rootConfig]);
  });

  it("ignores a reference to a non-JSON path or an oversized config", () => {
    write("notes.md", "# notes\n");
    write("big.json", JSON.stringify({ include: ["**/*.ts"], padding: "x".repeat(300_000) }));
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({ references: [{ path: "./notes.md" }, { path: "./big.json" }] }),
    );
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([rootConfig]);
  });

  it("visits a folder's own configs before the configs it references", () => {
    const references = Array.from({ length: 20 }, (_, i) => ({ path: `./c${i}` }));
    write("tsconfig.json", JSON.stringify({ references }));
    for (let i = 0; i < 20; i++) {
      write(`c${i}/tsconfig.json`, JSON.stringify({ include: ["**/*.ts"] }));
    }
    const sibling = write("tsconfig.test.json", JSON.stringify({ include: ["*.ts"] }));
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toContain(sibling);
  });

  it("stops after the config cap", () => {
    const references = Array.from({ length: 30 }, (_, i) => ({ path: `./c${i}` }));
    write("tsconfig.json", JSON.stringify({ references }));
    for (let i = 0; i < 30; i++) {
      write(`c${i}/tsconfig.json`, JSON.stringify({ include: ["**/*.ts"] }));
    }
    write("f.ts", "export const f = 1;\n");

    expect(findTsConfigsForFile(path.join(tmpDir, "f.ts"))).toHaveLength(20);
  });

  it("puts tsconfig.json before a sibling that sorts before it", () => {
    const rootConfig = write("tsconfig.json", JSON.stringify({ include: ["**/*.ts"] }));
    const earlier = write("tsconfig.a.json", JSON.stringify({ include: ["**/*.ts"] }));
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([rootConfig, earlier]);
  });

  it("ignores a .json file whose name does not start with tsconfig", () => {
    write("package.json", JSON.stringify({ include: ["**/*.ts"] }));
    const rootConfig = write("tsconfig.json", JSON.stringify({ include: ["**/*.ts"] }));
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([rootConfig]);
  });

  it("uses a config reached by reference even when it is not named tsconfig.json", () => {
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({ references: [{ path: "./tsconfig.lib.json" }] }),
    );
    const libConfig = write(
      "tsconfig.lib.json",
      JSON.stringify({ compilerOptions: { strict: false } }),
    );
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([libConfig, rootConfig]);
  });

  it("covers a config that holds only references, after the configs it references", () => {
    const libConfig = write("lib/tsconfig.json", JSON.stringify({ include: ["lib/**/*.ts"] }));
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({
        compilerOptions: { strict: true, composite: true },
        references: [{ path: "./lib" }],
      }),
    );
    const file = write("src/a.ts", "export const a = 1;\n");

    const candidates = findTsConfigsForFile(file);

    expect(candidates.map((candidate) => candidate.path)).toEqual([libConfig, rootConfig]);
    expect(candidates[1].fileNames).toContain(file);
  });

  it("reads a config at the size limit and skips one past it", () => {
    const head = '{"include":["**/*.ts"],"padding":"';
    const tail = '"}';
    const fill = 256 * 1024 - head.length - tail.length;
    const atLimit = write("tsconfig.limit.json", head + "x".repeat(fill) + tail);
    write("tsconfig.past.json", head + "x".repeat(fill + 1) + tail);
    write("f.ts", "export const f = 1;\n");

    expect(pathsFor("f.ts")).toEqual([atLimit]);
  });

  it("skips a config path that is not a regular file", async () => {
    const fifo = path.join(tmpDir, "tsconfig.fifo.json");
    execFileSync("mkfifo", [fifo]);
    write("src/f.ts", "export const f = 1;\n");
    const contents = JSON.stringify({ include: ["src/**/*.ts"] });
    const writer = spawn("timeout", ["2", "sh", "-c", `printf '%s' '${contents}' > '${fifo}'`], {
      stdio: "ignore",
    });

    try {
      expect(pathsFor("src/f.ts")).toEqual([]);
    } finally {
      writer.kill();
      await once(writer, "exit");
    }
  });

  it("does not read an extends target that is not a .json file", () => {
    write("base", JSON.stringify({ compilerOptions: { strict: true } }));
    write("tsconfig.json", JSON.stringify({ extends: "./base", include: ["src/**/*.ts"] }));
    write("src/a.ts", "export const a: number = 1;\n");

    const candidates = findTsConfigsForFile(path.join(tmpDir, "src/a.ts"));

    expect(candidates).toHaveLength(1);
    expect(candidates[0].options.strict).toBeUndefined();
    expect(candidates[0].useWalkParse).toBe(true);
  });

  it("resolves ./base to base.json when a folder named base sits beside it", () => {
    write("base/keep.txt", "");
    write("base.json", JSON.stringify({ compilerOptions: { strict: true } }));
    write("tsconfig.json", JSON.stringify({ extends: "./base", include: ["src/**/*.ts"] }));
    write("src/a.ts", "export const a: number = 1;\n");

    const candidates = findTsConfigsForFile(path.join(tmpDir, "src/a.ts"));

    expect(candidates).toHaveLength(1);
    expect(candidates[0].options.strict).toBe(true);
    expect(candidates[0].useWalkParse).toBe(false);
  });

  it("marks a config refused when it extends a FIFO or an oversized target", async () => {
    write(
      "oversized/tsconfig.json",
      JSON.stringify({ extends: "./base.json", include: ["**/*.ts"] }),
    );
    write(
      "oversized/base.json",
      JSON.stringify({ compilerOptions: { strict: true }, padding: "x".repeat(300_000) }),
    );
    write("fifo/tsconfig.json", JSON.stringify({ extends: "./base.conf", include: ["**/*.ts"] }));
    const fifo = path.join(tmpDir, "fifo", "base.conf");
    execFileSync("mkfifo", [fifo]);
    const writer = spawn("timeout", ["2", "sh", "-c", `printf '%s' '{}' > '${fifo}'`], {
      stdio: "ignore",
    });

    try {
      for (const dir of ["oversized", "fifo"]) {
        const candidates = findTsConfigsForFile(path.join(tmpDir, dir, "a.ts"));
        expect(candidates[0]?.useWalkParse).toBe(true);
      }
    } finally {
      writer.kill();
      await once(writer, "exit");
    }
  });

  it("finds a candidate in a parent folder", () => {
    const rootConfig = write("tsconfig.json", JSON.stringify({ include: ["src/**/*.ts"] }));
    write("src/deep/f.ts", "export const f = 1;\n");

    expect(pathsFor("src/deep/f.ts")).toEqual([rootConfig]);
  });

  it("ranks a references-only own config and its references before an unreferenced sibling", () => {
    const libConfig = write("lib/tsconfig.json", JSON.stringify({ include: ["lib/**/*.ts"] }));
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({
        compilerOptions: { composite: true, strict: true },
        references: [{ path: "./lib" }],
      }),
    );
    const testConfig = write("tsconfig.test.json", JSON.stringify({ include: ["src/**/*.ts"] }));
    write("src/a.ts", "export const a = 1;\n");

    expect(pathsFor("src/a.ts")).toEqual([libConfig, rootConfig, testConfig]);
  });

  it("ranks a bare tsconfig.json before a declaring sibling", () => {
    const rootConfig = write(
      "tsconfig.json",
      JSON.stringify({ compilerOptions: { strict: true } }),
    );
    const testConfig = write("tsconfig.test.json", JSON.stringify({ include: ["src/**/*.ts"] }));
    write("src/a.ts", "export const a = 1;\n");

    expect(pathsFor("src/a.ts")).toEqual([rootConfig, testConfig]);
  });

  it("reuses one parse across walks that share a cache", () => {
    write("tsconfig.json", JSON.stringify({ include: ["src/**/*.ts"] }));
    write("src/a.ts", "export const a = 1;\n");
    const parses = new Map();

    const first = findTsConfigsForFile(path.join(tmpDir, "src/a.ts"), parses);
    const second = findTsConfigsForFile(path.join(tmpDir, "src/b.ts"), parses);

    expect(second[0].options).toBe(first[0].options);
  });
});
