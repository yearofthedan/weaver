import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { FIXTURES, fixtureTest } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { makeThrowingScope } from "../ports/__testHelpers__/throwing-filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { searchText } from "./searchText.js";

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe("searchText operation", () => {
  fixtureTest(
    "finds all occurrences of a pattern across workspace files",
    async ({ seedNamedFixture }) => {
      const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const result = await searchText("greetUser", makeScope(sharedDir));

      expect(result.truncated).toBe(false);
      expect(result.matches.length).toBeGreaterThanOrEqual(2);

      const files = result.matches.map((m) => m.file);
      expect(files.some((f) => f.endsWith("utils.ts"))).toBe(true);
      expect(files.some((f) => f.endsWith("main.ts"))).toBe(true);

      for (const match of result.matches) {
        expect(match.line).toBeGreaterThan(0);
        expect(match.col).toBeGreaterThan(0);
        expect(match.matchText).toBe("greetUser");
        // Default response must have exactly 4 keys — no context or surroundingText
        expect(Object.keys(match)).toEqual(["file", "line", "col", "matchText"]);
        expect("context" in match).toBe(false);
        expect("surroundingText" in match).toBe(false);
      }
    },
  );

  fixtureTest("returns context lines when requested", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const result = await searchText("greetUser", makeScope(sharedDir), { context: 1 });

    expect(result.matches.length).toBeGreaterThan(0);
    const match = result.matches[0];
    // surroundingText should be a non-empty string containing the match line
    expect(typeof match.surroundingText).toBe("string");
    expect(match.surroundingText).toBeTruthy();
    // surroundingText uses \n as line separator (not terminator), so splitting it
    // yields the individual lines (including any blank lines in context)
    const surroundingLines = (match.surroundingText as string).split("\n");
    expect(surroundingLines.length).toBeGreaterThan(0);
    // No double newline at the end — lines are joined without a trailing \n\n
    expect(match.surroundingText).not.toMatch(/\n\n$/);
    // context: 1 gives up to 3 lines (before + match + after); at least 1
    expect(surroundingLines.length).toBeGreaterThanOrEqual(1);
    expect(surroundingLines.length).toBeLessThanOrEqual(3);
    // No context array present
    expect("context" in match).toBe(false);
  });

  fixtureTest("filters files by glob pattern", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // Only search main.ts
    const result = await searchText("greetUser", makeScope(sharedDir), { glob: "**/main.ts" });

    expect(result.matches.every((m) => m.file.endsWith("main.ts"))).toBe(true);
    expect(result.matches.some((m) => m.file.endsWith("utils.ts"))).toBe(false);
  });

  fixtureTest("returns empty matches when pattern is not found", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const result = await searchText("zzz_does_not_exist_zzz", makeScope(sharedDir));

    expect(result.matches).toHaveLength(0);
    expect(result.truncated).toBe(false);
  });

  fixtureTest("throws PARSE_ERROR for invalid regex", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    await expect(searchText("[invalid", makeScope(sharedDir))).rejects.toMatchObject({
      code: "PARSE_ERROR",
    });
  });

  fixtureTest("reports 1-based line and col", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // utils.ts line 1: "export function greetUser(name: string): string {"
    // "greetUser" starts at col 17
    const result = await searchText("greetUser", makeScope(sharedDir), { glob: "**/utils.ts" });

    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].line).toBe(1);
    expect(result.matches[0].col).toBe(17);
  });

  fixtureTest("skips sensitive files", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // Create a .env file in the fixture that contains the search term
    fs.writeFileSync(path.join(sharedDir, ".env"), "greetUser=secret\n");

    const result = await searchText("greetUser", makeScope(sharedDir));

    // .env should not appear in results
    expect(result.matches.every((m) => !m.file.endsWith(".env"))).toBe(true);
  });

  fixtureTest("respects maxResults cap and sets truncated=true", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // "e" appears many times; cap at 2
    const result = await searchText("e", makeScope(sharedDir), { maxResults: 2 });

    expect(result.matches.length).toBeLessThanOrEqual(2);
    expect(result.truncated).toBe(true);
  });

  fixtureTest(
    "throws REDOS for a catastrophic backtracking pattern",
    async ({ seedNamedFixture }) => {
      const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
      await expect(searchText("(a+)+$", makeScope(sharedDir))).rejects.toMatchObject({
        code: "REDOS",
      });
    },
  );

  fixtureTest("skips binary files (files containing a null byte)", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // Exercises the isBinaryContent path: charCodeAt === 0 must return true.
    const binaryContent = Buffer.concat([
      Buffer.from("greetUser"),
      Buffer.from([0x00]), // null byte marks it as binary
      Buffer.from("more content"),
    ]);
    fs.writeFileSync(path.join(sharedDir, "src/binary.bin"), binaryContent);

    const result = await searchText("greetUser", makeScope(sharedDir));
    expect(result.matches.every((m) => !m.file.endsWith("binary.bin"))).toBe(true);
  });

  fixtureTest("context lines do not extend before line 1", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // Exercises Math.max(0, lineIdx - context): start must be >= 1 even on first line.
    const result = await searchText("greetUser", makeScope(sharedDir), {
      glob: "**/utils.ts",
      context: 5,
    });

    expect(result.matches).toHaveLength(1);
    const surroundingText = result.matches[0].surroundingText as string;
    expect(typeof surroundingText).toBe("string");
    // surroundingText is bounded — cannot have more lines than exist in the file
    const surroundingLines = surroundingText.split("\n");
    expect(surroundingLines.length).toBeGreaterThanOrEqual(1);
    // context: 5 at line 1 → clamped, so we must not have more than min(2*5+1, fileLines)
    const content = fs.readFileSync(path.join(sharedDir, "src/utils.ts"), "utf8");
    const totalLines = content.split("\n").length;
    expect(surroundingLines.length).toBeLessThanOrEqual(Math.min(11, totalLines));
  });

  fixtureTest(
    "context lines do not extend past the last line of the file",
    async ({ seedNamedFixture }) => {
      const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
      // Exercises Math.min(lines.length - 1, lineIdx + context): end must not exceed EOF.
      const content = fs.readFileSync(path.join(sharedDir, "src/utils.ts"), "utf8");
      const totalLines = content.split("\n").length;

      const result = await searchText("greetUser", makeScope(sharedDir), {
        glob: "**/utils.ts",
        context: 100,
      });

      expect(result.matches.length).toBeGreaterThan(0);
      for (const match of result.matches) {
        const surroundingText = match.surroundingText as string;
        expect(typeof surroundingText).toBe("string");
        const surroundingLines = surroundingText.split("\n");
        // clamped to file size — cannot exceed totalLines
        expect(surroundingLines.length).toBeLessThanOrEqual(totalLines);
        expect(surroundingLines.length).toBeGreaterThanOrEqual(1);
      }
    },
  );

  fixtureTest(
    "searches in a non-git workspace (exercises the walkRecursive fallback)",
    async ({ dir }) => {
      // A bare temp dir with no .git so the git path fails and falls back to walkRecursive.
      fs.mkdirSync(path.join(dir, "src"), { recursive: true });
      fs.writeFileSync(path.join(dir, "src/hello.ts"), "export const greeting = 'hello';\n");

      const result = await searchText("greeting", makeScope(dir));

      expect(result.matches.length).toBeGreaterThan(0);
      expect(result.matches.some((m) => m.file.endsWith("hello.ts"))).toBe(true);
    },
  );

  fixtureTest("records unreadable files as skipped", async ({ dir }) => {
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    fs.writeFileSync(path.join(dir, "src/ok.ts"), "export const greeting = 'hello';\n");
    const unreadable = path.join(dir, "src/secret.ts");
    fs.writeFileSync(unreadable, "export const greeting = 'secret';\n");

    const scope = makeThrowingScope(dir, unreadable);
    const result = await searchText("greeting", scope);

    expect(result.matches.some((m) => m.file.endsWith("ok.ts"))).toBe(true);
    expect(result.matches.every((m) => !m.file.endsWith("secret.ts"))).toBe(true);
    expect(scope.skipped).toContain(unreadable);
  });

  fixtureTest(
    "skips a symlink that resolves outside the workspace and reports it",
    async ({ dir }) => {
      const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
      execSync("git init", { cwd: dir, env: gitEnv, stdio: "pipe" });
      fs.writeFileSync(path.join(dir, "secret.ts"), "const SECRET_SENTINEL = 1;\n");
      fs.mkdirSync(path.join(dir, "src"));
      fs.symlinkSync(path.join("..", "secret.ts"), path.join(dir, "src", "link.ts"));
      execSync("git add .", { cwd: dir, env: gitEnv, stdio: "pipe" });

      const workspace = path.join(dir, "src");
      const result = await searchText("SECRET_SENTINEL", makeScope(workspace));

      expect(result.matches).toEqual([]);
      expect(result.filesSkipped).toEqual([path.join(workspace, "link.ts")]);
    },
  );

  fixtureTest("each match reports the correct matchText", async ({ seedNamedFixture }) => {
    const sharedDir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // Verifies that m[0] (the actual match) is stored, not a mutated value.
    const result = await searchText("Hello", makeScope(sharedDir), { glob: "**/utils.ts" });

    expect(result.matches.length).toBeGreaterThan(0);
    for (const match of result.matches) {
      expect(match.matchText).toBe("Hello");
    }
  });

  fixtureTest("finds adjacent matches without skipping a character", async ({ dir }) => {
    fs.writeFileSync(path.join(dir, "adjacent.ts"), "aaaa\n");

    const result = await searchText("aa", makeScope(dir));

    expect(result.matches.map((m) => m.col)).toEqual([1, 3]);
  });

  fixtureTest(
    "searches a file whose null byte sits past the binary sniff window",
    async ({ dir }) => {
      fs.writeFileSync(path.join(dir, "late-null.ts"), `${"a".repeat(600)}\0needle\n`);

      const result = await searchText("needle", makeScope(dir));

      expect(result.matches.map((m) => m.file)).toEqual([path.join(dir, "late-null.ts")]);
    },
  );

  fixtureTest(
    "trailing newline stripping: identical results for files with and without trailing newline",
    async ({ dir }) => {
      fs.mkdirSync(path.join(dir, "src"), { recursive: true });
      fs.writeFileSync(path.join(dir, "src/with.ts"), "aaa\nbbb\nccc\n");
      fs.writeFileSync(path.join(dir, "src/without.ts"), "aaa\nbbb\nccc");

      const withNl = await searchText("bbb", makeScope(dir), { glob: "**/with.ts", context: 10 });
      const withoutNl = await searchText("bbb", makeScope(dir), {
        glob: "**/without.ts",
        context: 10,
      });

      expect(withNl.matches[0].surroundingText).toBe("aaa\nbbb\nccc");
      expect(withoutNl.matches[0].surroundingText).toBe("aaa\nbbb\nccc");
      expect(withNl.matches[0].surroundingText?.split("\n")).toHaveLength(3);
      expect(withoutNl.matches[0].surroundingText?.split("\n")).toHaveLength(3);
    },
  );

  fixtureTest("surroundingText contains exactly the right window of lines", async ({ dir }) => {
    // Verifies that lines.slice(start, end + 1) correctly limits the window:
    // a 5-line file with a match on line 3 and context 1 should give exactly 3 lines.
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    fs.writeFileSync(path.join(dir, "src/five.ts"), "line1\nline2\nMATCH\nline4\nline5\n");

    const result = await searchText("MATCH", makeScope(dir), { context: 1 });

    expect(result.matches).toHaveLength(1);
    const surrounding = result.matches[0].surroundingText as string;
    const surroundingLines = surrounding.split("\n");
    // context 1 around line 3 in a 5-line file → lines 2, 3, 4 = exactly 3
    expect(surroundingLines).toHaveLength(3);
    expect(surroundingLines[0]).toBe("line2");
    expect(surroundingLines[1]).toBe("MATCH");
    expect(surroundingLines[2]).toBe("line4");
  });

  fixtureTest(
    "surroundingText is clamped to exact file boundaries (not beyond)",
    async ({ dir }) => {
      // Exercises Math.min(lines.length - 1, lineIdx + context): with match on last line
      // and context 5, the window must be exactly the available lines, not beyond.
      fs.mkdirSync(path.join(dir, "src"), { recursive: true });
      // 3-line file; match on line 3 (last line) with context 5
      fs.writeFileSync(path.join(dir, "src/three.ts"), "line1\nline2\nMATCH\n");

      const result = await searchText("MATCH", makeScope(dir), { context: 5 });

      expect(result.matches).toHaveLength(1);
      const surrounding = result.matches[0].surroundingText as string;
      const surroundingLines = surrounding.split("\n");
      // Only 3 lines exist; clamped to [0..2] so all 3 lines appear
      expect(surroundingLines).toHaveLength(3);
      expect(surroundingLines[2]).toBe("MATCH");
    },
  );

  fixtureTest(
    "zero-length match advances through all positions without skipping",
    async ({ dir }) => {
      fs.mkdirSync(path.join(dir, "src"), { recursive: true });
      fs.writeFileSync(path.join(dir, "src/short.ts"), "ab");

      const result = await searchText("(?:)", makeScope(dir), { maxResults: 100 });

      // "ab" has 3 zero-length match positions: before 'a', before 'b', after 'b'
      expect(result.matches).toHaveLength(3);
      expect(result.matches.map((m) => m.col)).toEqual([1, 2, 3]);
      expect(result.matches.every((m) => m.matchText === "")).toBe(true);
    },
  );
});

describe("searchText — brace glob wiring", () => {
  fixtureTest(
    "brace glob matches files with any of the expanded extensions",
    async ({ seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        "src/app.ts": "const MARKER = 1;\n",
        "docs/guide.md": "# MARKER\n",
        "src/styles.css": "/* unrelated */\n",
      });

      const result = await searchText("MARKER", makeScope(dir), { glob: "**/*.{ts,md}" });

      const files = result.matches.map((m) => m.file);
      expect(files.some((f) => f.endsWith("app.ts"))).toBe(true);
      expect(files.some((f) => f.endsWith("guide.md"))).toBe(true);
      // .css file is outside the expanded set
      expect(files.every((f) => !f.endsWith("styles.css"))).toBe(true);
    },
  );

  fixtureTest(
    "unsupported glob syntax throws INVALID_GLOB rather than returning empty matches",
    async ({ seedInlineFixture }) => {
      const dir = await seedInlineFixture({ "src/app.ts": "const x = 1;\n" });

      await expect(searchText("x", makeScope(dir), { glob: "src/[abc].ts" })).rejects.toMatchObject(
        { code: "INVALID_GLOB" },
      );
    },
  );
});

describe("searchText — excludeGlob", () => {
  fixtureTest(
    "excludes files matching excludeGlob from an unfiltered search",
    async ({ seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        "docs/archive/old.md": "foo\n",
        "src/a.ts": "foo\n",
      });

      const result = await searchText("foo", makeScope(dir), { excludeGlob: "docs/archive/**" });

      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].file.endsWith(path.join("src", "a.ts"))).toBe(true);
    },
  );

  fixtureTest(
    "applies excludeGlob after glob, not instead of it",
    async ({ seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        "docs/archive/old.md": "foo\n",
        "docs/guide.md": "foo\n",
        "src/a.ts": "foo\n",
      });

      const result = await searchText("foo", makeScope(dir), {
        glob: "**/*.md",
        excludeGlob: "docs/archive/**",
      });

      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].file.endsWith(path.join("docs", "guide.md"))).toBe(true);
    },
  );
});
