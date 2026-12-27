import type ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { InMemoryFileSystem } from "../../ports/__testHelpers__/in-memory-filesystem.js";
import type { FileSystem } from "../../ports/filesystem.js";
import { type DiagnosticService, DiagnosticServiceCache } from "./diagnostic-service.js";

const OPTIONS = { noLib: true };

function fsWith(files: Record<string, string>): InMemoryFileSystem {
  const fs = new InMemoryFileSystem();
  for (const [path, content] of Object.entries(files)) {
    fs.writeFile(path, content);
  }
  return fs;
}

function serviceFor(
  compilerOptions: ts.CompilerOptions,
  rootNames: string[],
  tsConfigPath: string | null,
  fs: FileSystem,
): DiagnosticService {
  return new DiagnosticServiceCache().get(tsConfigPath, () => ({
    compilerOptions,
    rootNames,
    fs,
  }));
}

describe("the diagnostic service", () => {
  it("computes semantic diagnostics from file content read through the given FileSystem", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 'oops';" });

    const service = serviceFor(OPTIONS, ["/proj/a.ts"], null, fs);

    expect(service.getSemanticDiagnostics("/proj/a.ts").map((d) => d.code)).toContain(2322);
  });

  it("reports no diagnostics for content that type-checks cleanly", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 1;" });

    const service = serviceFor(OPTIONS, ["/proj/a.ts"], null, fs);

    expect(service.getSemanticDiagnostics("/proj/a.ts")).toEqual([]);
  });

  it("type-checks a file nested below the tsconfig", () => {
    const fs = fsWith({ "/proj/nested/a.ts": "const x: number = 1;" });

    const service = serviceFor(OPTIONS, ["/proj/nested/a.ts"], "/proj/nested/tsconfig.json", fs);

    expect(service.getSemanticDiagnostics("/proj/nested/a.ts")).toEqual([]);
  });

  it("throws naming the file when asked about one the program does not contain", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 1;" });

    const service = serviceFor(OPTIONS, ["/proj/a.ts"], null, fs);

    expect(() => service.getSemanticDiagnostics("/proj/absent.ts")).toThrow("/proj/absent.ts");
  });

  it("treats a file the FileSystem cannot read as absent rather than propagating the error", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 1;" });
    fs.readFile = () => {
      throw new Error("EACCES");
    };

    const service = serviceFor(OPTIONS, ["/proj/a.ts"], null, fs);

    expect(service.getProgram().getSourceFile("/proj/a.ts")).toBeUndefined();
  });

  it("resolves a relative import through the FileSystem's directory probes", () => {
    const fs = fsWith({
      "/proj/a.ts": 'import { y } from "./b.js";\nconst x: number = y;',
      "/proj/b.ts": "export const y = 'not a number';",
    });

    const service = serviceFor(
      { noLib: true, module: 99, moduleResolution: 99 },
      ["/proj/a.ts", "/proj/b.ts"],
      "/proj/tsconfig.json",
      fs,
    );

    expect(service.getSemanticDiagnostics("/proj/a.ts").map((d) => d.code)).toContain(2322);
  });

  it("parses with parent pointers, which a consumer of getProgram may walk", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 1;" });

    const service = serviceFor(OPTIONS, ["/proj/a.ts"], null, fs);

    const statement = service.getProgram().getSourceFile("/proj/a.ts")?.statements[0];
    expect(statement?.parent).toBeDefined();
  });

  it("matches file names case-sensitively", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 1;" });

    const service = serviceFor(OPTIONS, ["/proj/a.ts"], null, fs);

    expect(service.getProgram().getSourceFile("/proj/A.ts")).toBeUndefined();
  });
});

describe("DiagnosticServiceCache", () => {
  const emptyProject = () => ({ compilerOptions: OPTIONS, rootNames: [], fs: fsWith({}) });

  it("returns the same entry for the same tsconfig path without rebuilding", () => {
    const cache = new DiagnosticServiceCache();
    const first = cache.get("/proj/tsconfig.json", emptyProject);
    const firstProgram = first.getProgram();

    const second = cache.get("/proj/tsconfig.json", emptyProject);

    expect(second).toBe(first);
    expect(second.getProgram()).toBe(firstProgram);
  });

  it("keeps separate entries for different tsconfig paths, including no-tsconfig", () => {
    const cache = new DiagnosticServiceCache();

    const forConfig = cache.get("/proj/tsconfig.json", emptyProject);
    const forOtherConfig = cache.get("/other/tsconfig.json", emptyProject);
    const forNoConfig = cache.get(null, emptyProject);

    expect(forConfig).not.toBe(forOtherConfig);
    expect(forConfig).not.toBe(forNoConfig);
    expect(cache.get(null, emptyProject)).toBe(forNoConfig);
  });

  it("rebuilds on the next get after invalidate", () => {
    const cache = new DiagnosticServiceCache();
    const first = cache.get("/proj/tsconfig.json", emptyProject);

    cache.invalidate("/proj/tsconfig.json");

    expect(cache.get("/proj/tsconfig.json", emptyProject)).not.toBe(first);
  });

  it("rebuilds when the config's file list changed, keeping the parses it can", () => {
    const fs = fsWith({ "/proj/a.ts": "const x: number = 1;", "/proj/b.ts": "const y = 2;" });
    const cache = new DiagnosticServiceCache();
    const readSpy = vi.spyOn(fs, "readFile");
    const first = cache.get("/proj/tsconfig.json", () => ({
      compilerOptions: OPTIONS,
      rootNames: ["/proj/a.ts"],
      fs,
    }));
    first.getProgram();
    readSpy.mockClear();

    const second = cache.get("/proj/tsconfig.json", () => ({
      compilerOptions: OPTIONS,
      rootNames: ["/proj/a.ts", "/proj/b.ts"],
      fs,
    }));

    expect(second).not.toBe(first);
    expect(second.getProgram().getSourceFile("/proj/b.ts")).toBeDefined();
    expect(readSpy.mock.calls.map(([path]) => path)).toEqual(["/proj/b.ts"]);
  });

  it("rebuilds when the config's options changed", () => {
    const fs = fsWith({ "/proj/a.ts": "export function f(x) {\n  return x;\n}" });
    const rootNames = ["/proj/a.ts"];
    const cache = new DiagnosticServiceCache();

    const before = cache.get("/proj/tsconfig.json", () => ({
      compilerOptions: { ...OPTIONS, noImplicitAny: false },
      rootNames,
      fs,
    }));

    expect(before.getSemanticDiagnostics("/proj/a.ts")).toEqual([]);

    const after = cache.get("/proj/tsconfig.json", () => ({
      compilerOptions: { ...OPTIONS, noImplicitAny: true },
      rootNames,
      fs,
    }));

    expect(after.getSemanticDiagnostics("/proj/a.ts").map((d) => d.code)).toEqual([7006]);
  });

  it("does not reuse parses across a change of the compiler options", () => {
    const fs = fsWith({ "/proj/a.ts": "const shared = 1;", "/proj/b.ts": "const shared = 2;" });
    const rootNames = ["/proj/a.ts", "/proj/b.ts"];
    const cache = new DiagnosticServiceCache();

    const forced = cache.get("/proj/tsconfig.json", () => ({
      compilerOptions: { ...OPTIONS, moduleDetection: 3 },
      rootNames,
      fs,
    }));

    expect(forced.getSemanticDiagnostics("/proj/a.ts")).toEqual([]);

    const auto = cache.get("/proj/tsconfig.json", () => ({
      compilerOptions: { ...OPTIONS },
      rootNames,
      fs,
    }));

    expect(auto.getSemanticDiagnostics("/proj/a.ts").map((d) => d.code)).toEqual([2451]);
  });

  it("invalidating an unbuilt tsconfig path is a no-op", () => {
    const cache = new DiagnosticServiceCache();
    expect(() => cache.invalidate("/never/built/tsconfig.json")).not.toThrow();
  });

  it("invalidating one tsconfig path leaves other cached entries untouched", () => {
    const cache = new DiagnosticServiceCache();
    const untouched = cache.get("/other/tsconfig.json", emptyProject);
    cache.get("/proj/tsconfig.json", emptyProject);

    cache.invalidate("/proj/tsconfig.json");

    expect(cache.get("/other/tsconfig.json", emptyProject)).toBe(untouched);
  });

  describe("retained parse cache", () => {
    const TSCONFIG = "/proj/tsconfig.json";
    const ROOTS = ["/proj/a.ts", "/proj/b.ts", "/proj/c.ts"];

    function arrange() {
      const fs = fsWith({
        "/proj/a.ts": "const x: number = 1;",
        "/proj/b.ts": "const y = 2;",
        "/proj/c.ts": "const z = 3;",
      });
      const cache = new DiagnosticServiceCache();
      const load = () => ({ compilerOptions: OPTIONS, rootNames: ROOTS, fs });
      return { fs, cache, load };
    }

    it("reports a newly introduced type error after evictFile drops the changed file's parse", () => {
      const { fs, cache, load } = arrange();

      expect(cache.get(TSCONFIG, load).getSemanticDiagnostics("/proj/a.ts")).toEqual([]);

      fs.writeFile("/proj/a.ts", "const x: number = 'oops';");
      cache.evictFile("/proj/a.ts");

      expect(
        cache
          .get(TSCONFIG, load)
          .getSemanticDiagnostics("/proj/a.ts")
          .map((d) => d.code),
      ).toContain(2322);
    });

    it("evicts a shared file from every tsconfig that parsed it", () => {
      const { cache, load } = arrange();
      const OTHER = "/proj/other/tsconfig.json";

      const first = cache.get(TSCONFIG, load);
      first.getProgram();
      const otherFirst = cache.get(OTHER, load);
      otherFirst.getProgram();

      cache.evictFile("/proj/a.ts");

      expect(cache.get(TSCONFIG, load)).not.toBe(first);
      expect(cache.get(OTHER, load)).not.toBe(otherFirst);
    });

    it("keeps the built service when the evicted path was never parsed", () => {
      const { cache, load } = arrange();

      const first = cache.get(TSCONFIG, load);
      first.getProgram();

      cache.evictFile("/proj/not-a-source-file.md");

      expect(cache.get(TSCONFIG, load)).toBe(first);
    });

    it("rebuilds when evictFile names a root the program never parsed", () => {
      const fs = fsWith({ "/proj/a.ts": "const x: number = 1;" });
      const cache = new DiagnosticServiceCache();
      const roots = ["/proj/a.ts", "/proj/x.ts"];
      const load = () => ({ compilerOptions: OPTIONS, rootNames: roots, fs });

      const first = cache.get(TSCONFIG, load);
      expect(() => first.getSemanticDiagnostics("/proj/x.ts")).toThrow("/proj/x.ts");

      fs.writeFile("/proj/x.ts", "const y: number = 'oops';");
      cache.evictFile("/proj/x.ts");

      const after = cache.get(TSCONFIG, load);
      expect(after).not.toBe(first);
      expect(after.getSemanticDiagnostics("/proj/x.ts").map((d) => d.code)).toEqual([2322]);
    });

    it("rebuilds when evictFile names a path the program looked for and did not find", () => {
      const fs = fsWith({ "/proj/a.ts": 'import { y } from "./x";\nconst n: number = y;' });
      const rootNames = ["/proj/a.ts"];
      const cache = new DiagnosticServiceCache();
      const load = () => ({
        compilerOptions: { ...OPTIONS, module: 1, moduleResolution: 2 },
        rootNames,
        fs,
      });

      const first = cache.get(TSCONFIG, load);
      first.getProgram();

      fs.writeFile("/proj/x.ts", "export const y: number = 'oops';");
      cache.evictFile("/proj/x.ts");

      const after = cache.get(TSCONFIG, load);
      expect(after).not.toBe(first);
      expect(after.getProgram().getSourceFile("/proj/x.ts")).toBeDefined();
    });

    it("rebuilds when evictFile names a file inside a folder the program looked for and did not find", () => {
      const fs = fsWith({ "/proj/a.ts": 'import { y } from "./x";\nconst n: number = y;' });
      const rootNames = ["/proj/a.ts"];
      const cache = new DiagnosticServiceCache();
      const load = () => ({
        compilerOptions: { ...OPTIONS, module: 1, moduleResolution: 2 },
        rootNames,
        fs,
      });

      const first = cache.get(TSCONFIG, load);
      first.getProgram();

      fs.writeFile("/proj/x/index.ts", "export const y: number = 'oops';");
      cache.evictFile("/proj/x/index.ts");

      const after = cache.get(TSCONFIG, load);
      expect(after).not.toBe(first);
      expect(after.getProgram().getSourceFile("/proj/x/index.ts")).toBeDefined();
    });

    it.each([
      {
        signal: "evictFile",
        evict: (cache: DiagnosticServiceCache) => cache.evictFile("/proj/a.ts"),
        expected: ["/proj/a.ts"],
      },
      {
        signal: "invalidate",
        evict: (cache: DiagnosticServiceCache) => cache.invalidate(TSCONFIG),
        expected: ROOTS,
      },
    ])("re-parses only what $signal evicted", ({ evict, expected }) => {
      const { fs, cache, load } = arrange();
      const readSpy = vi.spyOn(fs, "readFile");

      cache.get(TSCONFIG, load).getProgram();
      readSpy.mockClear();

      evict(cache);
      cache.get(TSCONFIG, load).getProgram();

      expect(readSpy.mock.calls.map(([path]) => path).sort()).toEqual([...expected].sort());
    });
  });

  describe("evictAll", () => {
    it("rebuilds every tsconfig's program on the next get", () => {
      const firstConfig = "/proj/tsconfig.json";
      const secondConfig = "/other/tsconfig.json";
      const firstFs = fsWith({ "/proj/a.ts": "const a = 1;" });
      const secondFs = fsWith({ "/other/b.ts": "const b = 1;" });
      const loadFirst = () => ({
        compilerOptions: OPTIONS,
        rootNames: ["/proj/a.ts"],
        fs: firstFs,
      });
      const loadSecond = () => ({
        compilerOptions: OPTIONS,
        rootNames: ["/other/b.ts"],
        fs: secondFs,
      });
      const cache = new DiagnosticServiceCache();
      const firstRead = vi.spyOn(firstFs, "readFile");
      const secondRead = vi.spyOn(secondFs, "readFile");

      cache.get(firstConfig, loadFirst).getProgram();
      cache.get(secondConfig, loadSecond).getProgram();
      firstRead.mockClear();
      secondRead.mockClear();

      cache.evictAll();
      cache.get(firstConfig, loadFirst).getProgram();
      cache.get(secondConfig, loadSecond).getProgram();

      expect(firstRead).toHaveBeenCalled();
      expect(secondRead).toHaveBeenCalled();
    });

    it("causes the next get to rebuild from disk", () => {
      const tsconfig = "/proj/tsconfig.json";
      const roots = ["/proj/a.ts", "/proj/b.ts"];
      const fs = fsWith({ "/proj/a.ts": "const x = 1;", "/proj/b.ts": "const y = 2;" });
      const cache = new DiagnosticServiceCache();
      const load = () => ({ compilerOptions: OPTIONS, rootNames: roots, fs });
      const readSpy = vi.spyOn(fs, "readFile");

      cache.get(tsconfig, load).getProgram();
      readSpy.mockClear();

      cache.evictAll();
      cache.get(tsconfig, load).getProgram();

      expect(readSpy).toHaveBeenCalled();
    });
  });
});
