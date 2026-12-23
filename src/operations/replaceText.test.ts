import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { FIXTURES, readFile, fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { makeThrowingScope } from "../ports/__testHelpers__/throwing-filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { replaceText } from "./replaceText.js";

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

function linkToEnv(dir: string): string {
  fs.writeFileSync(path.join(dir, ".env"), "API_KEY=secret\n");
  const link = path.join(dir, "notes.txt");
  fs.symlinkSync(".env", link);
  return link;
}

describe("replaceText operation", () => {
  describe("pattern mode", () => {
    test("leaves a sensitive file alone when a symlink in the workspace points at it", async ({
      dir,
    }) => {
      linkToEnv(dir);
      fs.writeFileSync(path.join(dir, "plain.txt"), "API_KEY=documented\n");
      const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
      execSync("git init && git add .", { cwd: dir, env, stdio: "pipe" });

      const result = await replaceText(makeScope(dir), { pattern: "API_KEY", replacement: "X" });

      expect(result).toEqual({
        filesModified: [path.join(dir, "plain.txt")],
        replacementCount: 1,
      });
      expect(readFile(dir, ".env")).toBe("API_KEY=secret\n");
    });

    test("records unreadable files as skipped", async ({ seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        "src/ok.ts": "export const foo = 'bar';\n",
        "src/secret.ts": "export const foo = 'secret';\n",
      });
      const unreadable = path.join(dir, "src/secret.ts");
      const scope = makeThrowingScope(dir, unreadable);
      await replaceText(scope, { pattern: "foo", replacement: "baz" });

      expect(scope.skipped).toContain(unreadable);
    });

    test("throws VALIDATION_ERROR when only pattern is provided without replacement", async ({
      dir,
    }) => {
      await expect(replaceText(makeScope(dir), { pattern: "foo" })).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });

    test("throws VALIDATION_ERROR when only replacement is provided without pattern", async ({
      dir,
    }) => {
      await expect(replaceText(makeScope(dir), { replacement: "bar" })).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });
  });

  describe("surgical mode", () => {
    test("refuses an edit through a symlink to a sensitive file", async ({ dir }) => {
      const link = linkToEnv(dir);

      await expect(
        replaceText(makeScope(dir), {
          edits: [{ file: link, line: 1, col: 1, oldText: "API_KEY", newText: "X" }],
        }),
      ).rejects.toMatchObject({ code: "SENSITIVE_FILE" });

      expect(readFile(dir, ".env")).toBe("API_KEY=secret\n");
    });

    test("rejects an outside path before reading it, even when oldText would not match", async ({
      dir,
    }) => {
      await expect(
        replaceText(makeScope(dir), {
          edits: [{ file: "/etc/passwd", line: 1, col: 1, oldText: "no-such-text", newText: "x" }],
        }),
      ).rejects.toMatchObject({ code: "WORKSPACE_VIOLATION" });
    });

    test("throws TEXT_MISMATCH with an out-of-range message when the line is zero or negative", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      await expect(
        replaceText(makeScope(dir), {
          edits: [
            {
              file: path.join(dir, "src/utils.ts"),
              line: 0,
              col: 1,
              oldText: "greetUser",
              newText: "whatever",
            },
          ],
        }),
      ).rejects.toMatchObject({
        code: "TEXT_MISMATCH",
        message: expect.stringContaining("out of range"),
      });
    });

    test("requires either pattern+replacement or edits", async ({ dir }) => {
      await expect(replaceText(makeScope(dir), {})).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });

    test("resolves relative edit paths against the scope root, absolute ones as given", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const absolute = path.join(dir, "src/utils.ts");

      const result = await replaceText(makeScope(dir), {
        edits: [
          { file: "src/utils.ts", line: 1, col: 17, oldText: "greetUser", newText: "hi" },
          { file: absolute, line: 2, col: 11, oldText: "Hello", newText: "Hey" },
        ],
      });

      expect(result.filesModified).toEqual([absolute]);
      expect(result.replacementCount).toBe(2);
      expect(readFile(dir, "src/utils.ts")).toBe(
        `export function hi(name: string): string {\n  return \`Hey, \${name}\`;\n}\n`,
      );
    });
  });
});
