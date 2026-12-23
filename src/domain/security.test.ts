import { describe, expect, it } from "vitest";
import { isWithinWorkspace, validateFilePath } from "./security.js";

describe("validateFilePath", () => {
  it.each([
    ["null byte (\\x00)", "/workspace/src/foo\x00bar.ts"],
    ["newline (\\n)", "/workspace/src/foo\nbar.ts"],
    ["unit separator (\\x1f)", "/workspace/src/foo\x1fbar.ts"],
  ])("rejects a path containing a control character — %s", (_label, filePath) => {
    const result = validateFilePath(filePath);
    expect(result).toEqual({ ok: false, reason: "CONTROL_CHARS" });
  });

  it.each([
    ["question mark (URI query)", "/workspace/src/foo.ts?v=1"],
    ["hash (URI fragment)", "/workspace/src/foo.ts#anchor"],
  ])("rejects a path containing a URI special character — %s", (_label, filePath) => {
    const result = validateFilePath(filePath);
    expect(result).toEqual({ ok: false, reason: "URI_FRAGMENT" });
  });

  it.each([
    ["plain absolute path", "/workspace/src/foo.ts"],
    ["path with spaces and unicode", "/workspace/src/my file (v2) — naïve.ts"],
    ["path with hyphens and parentheses", "/workspace/src/my-module (copy).ts"],
  ])("accepts a valid path — %s", (_label, filePath) => {
    const result = validateFilePath(filePath);
    expect(result).toEqual({ ok: true });
  });

  it("returns { ok: false } for a null-byte path without throwing", () => {
    const filePath = "/workspace/src/foo\x00bar.ts";
    let result: ReturnType<typeof validateFilePath> | undefined;
    expect(() => {
      result = validateFilePath(filePath);
    }).not.toThrow();
    expect(result).toMatchObject({ ok: false });
  });
});

describe("isWithinWorkspace", () => {
  const ws = "/tmp/my-workspace";

  it.each([
    { filePath: "/tmp/my-workspace/src/foo.ts", expected: true, desc: "path inside workspace" },
    { filePath: "/tmp/my-workspace", expected: true, desc: "workspace root itself" },
    {
      filePath: "/tmp/my-workspace-other/file.ts",
      expected: false,
      desc: "sibling dir sharing the workspace prefix",
    },
    { filePath: "/tmp/other/file.ts", expected: false, desc: "completely different directory" },
    {
      filePath: "/tmp/my-workspace/../other/file.ts",
      expected: false,
      desc: "path escaping via ..",
    },
    { filePath: "/tmp/my-workspace/a/b/c/d/index.ts", expected: true, desc: "deeply nested path" },
    { filePath: "/tmp", expected: false, desc: "parent of the workspace" },
    { filePath: "/", expected: false, desc: "root path" },
    {
      filePath: "/tmp/my-workspace/src/index.ts",
      expected: true,
      desc: "path computed with path.join",
    },
  ])("$desc", ({ filePath, expected }) => {
    expect(isWithinWorkspace(filePath, ws)).toBe(expected);
  });

  it("returns true for a lexically-inside path that does not exist on disk", () => {
    expect(isWithinWorkspace("/tmp/my-workspace/ghost/does-not-exist.ts", ws)).toBe(true);
  });

  it("workspace root itself equals the empty relative path (zero-length rel)", () => {
    expect(isWithinWorkspace(ws, ws)).toBe(true);
  });
});
