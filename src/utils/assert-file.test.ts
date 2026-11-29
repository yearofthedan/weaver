import { describe, expect, it } from "vitest";
import { EngineError } from "../domain/errors.js";
import { InMemoryFileSystem } from "../ports/in-memory-filesystem.js";
import { assertFileExists, assertSupportedSourceFile, assertTsConfigFile } from "./assert-file.js";
import { TS_EXTENSIONS } from "./extensions.js";

describe("assertFileExists", () => {
  it("returns the resolved absolute path for an existing file", () => {
    const fs = new InMemoryFileSystem();
    fs.writeFile("/project/src/test.ts", "");

    expect(assertFileExists("/project/src/test.ts", fs)).toBe("/project/src/test.ts");
  });

  it("resolves a relative path to absolute before checking existence", () => {
    const fs = new InMemoryFileSystem();
    const abs = fs.resolve("rel/test.ts");
    fs.writeFile(abs, "");

    // The file is only stored under its absolute path, so a correct
    // implementation must resolve before calling exists().
    expect(assertFileExists("rel/test.ts", fs)).toBe(abs);
  });

  it("throws FILE_NOT_FOUND for a missing file", () => {
    const fs = new InMemoryFileSystem();

    expect(() => assertFileExists("/nonexistent/path/file.ts", fs)).toThrow(EngineError);
    expect(() => assertFileExists("/nonexistent/path/file.ts", fs)).toThrow(
      expect.objectContaining({ code: "FILE_NOT_FOUND" }),
    );
  });

  it("includes the original filePath in the error message", () => {
    const fs = new InMemoryFileSystem();
    const missing = "/no/such/file.ts";
    let err: unknown;
    try {
      assertFileExists(missing, fs);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(EngineError);
    expect((err as EngineError).message).toContain(missing);
  });
});

describe("assertSupportedSourceFile", () => {
  it.each([...TS_EXTENSIONS])("accepts %s", (ext) => {
    expect(() => assertSupportedSourceFile(`/ws/src/file${ext}`)).not.toThrow();
  });

  it("rejects a .vue path with NOT_SUPPORTED, naming the path and the accepted extensions", () => {
    expect(() => assertSupportedSourceFile("/ws/src/App.vue")).toThrow(
      expect.objectContaining({
        code: "NOT_SUPPORTED",
        message:
          "Not a supported source file: /ws/src/App.vue — weaver handles .ts, .tsx, .mts, .cts, .js, .jsx",
      }),
    );
  });

  it("rejects the extension in any case", () => {
    expect(() => assertSupportedSourceFile("/ws/src/App.VUE")).toThrow(
      expect.objectContaining({ code: "NOT_SUPPORTED" }),
    );
  });

  it("accepts a path whose name merely contains vue", () => {
    expect(() => assertSupportedSourceFile("/ws/src/vue.ts")).not.toThrow();
  });

  it("rejects a path with no extension", () => {
    expect(() => assertSupportedSourceFile("/ws/src/Makefile")).toThrow(
      expect.objectContaining({ code: "NOT_SUPPORTED" }),
    );
  });
});

describe("assertTsConfigFile", () => {
  it("throws FILE_NOT_FOUND naming a path that does not exist", () => {
    const fs = new InMemoryFileSystem();

    expect(() => assertTsConfigFile("/project/tsconfig.json", fs)).toThrow(
      expect.objectContaining({
        code: "FILE_NOT_FOUND",
        message: "tsconfig not found: /project/tsconfig.json",
      }),
    );
  });

  it("throws FILE_NOT_FOUND when the path is a directory", () => {
    const fs = new InMemoryFileSystem();
    fs.mkdir("/project/tsconfig.json");

    expect(() => assertTsConfigFile("/project/tsconfig.json", fs)).toThrow(
      expect.objectContaining({ code: "FILE_NOT_FOUND" }),
    );
  });
});
