import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { fixtureTest as test } from "../helpers.js";
import { writeApprovedResponses } from "./scenario-approve.js";
import { writeThen } from "./scenario-markdown.js";
import type { Tree } from "./scenario-oracle.js";
import { expandResponseSugar } from "./scenario-schema.js";

const NAME = "the move whose response the run disagreed with";

const STATED = { status: "success", filesModified: ["src/a.ts"], typeErrors: "none" };

const WARN_RESPONSE: Record<string, unknown> = {
  status: "warn",
  filesModified: ["src/a.ts"],
  typeErrors: [{ file: "src/a.ts", line: 1, message: "boom" }],
  typeErrorCount: 1,
  typeErrorsTruncated: false,
};

const TREE: Tree = { "src/a.ts": "const a = 1;\n", "tsconfig.json": "{}\n" };

const AUTHORED = `# ${NAME}

## Given

\`\`\`ts src/a.ts
const a = 1;
\`\`\`

## When

\`\`\`sh
weaver move-file '{"oldPath": "src/a.ts", "newPath": "lib/a.ts"}'
\`\`\`

## Then
`;

function recorded(then: { response?: unknown; files: Tree }): string {
  return writeThen(AUTHORED, "a-case.md", then);
}

describe("response approval", () => {
  test("rewrites `## Then` when the run disagreed with the response it states", async ({ dir }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, recorded({ response: STATED, files: TREE }));
    const observed = new Map([
      [NAME, { response: expandResponseSugar(WARN_RESPONSE), tree: TREE }],
    ]);

    expect(writeApprovedResponses(dir, observed)).toEqual([NAME]);
    expect(fs.readFileSync(file, "utf8")).toBe(recorded({ response: WARN_RESPONSE, files: TREE }));
  });

  test("leaves a case alone when the response and the tree are what the run observed", async ({
    dir,
  }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, recorded({ response: STATED, files: TREE }));
    const observed = new Map([[NAME, { response: expandResponseSugar(STATED), tree: TREE }]]);

    expect(writeApprovedResponses(dir, observed)).toEqual([]);
    expect(fs.readFileSync(file, "utf8")).toBe(recorded({ response: STATED, files: TREE }));
  });

  test("rewrites the tree alone when the response already agrees", async ({ dir }) => {
    const file = path.join(dir, "a-case.md");
    const stale: Tree = { "src/a.ts": "const a = 2;\n", "tsconfig.json": "{}\n" };
    fs.writeFileSync(file, recorded({ response: STATED, files: stale }));
    const observed = new Map([[NAME, { response: expandResponseSugar(STATED), tree: TREE }]]);

    expect(writeApprovedResponses(dir, observed)).toEqual([NAME]);
    expect(fs.readFileSync(file, "utf8")).toBe(recorded({ response: STATED, files: TREE }));
  });

  test("leaves the file untouched when the run played no scenario from it", async ({ dir }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, recorded({ response: STATED, files: TREE }));

    expect(writeApprovedResponses(dir, new Map())).toEqual([]);
    expect(fs.readFileSync(file, "utf8")).toBe(recorded({ response: STATED, files: TREE }));
  });

  test("writes the clean type check back as the `none` sugar", async ({ dir }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, recorded({ response: WARN_RESPONSE, files: TREE }));
    const observed = new Map([[NAME, { response: expandResponseSugar(STATED), tree: TREE }]]);

    expect(writeApprovedResponses(dir, observed)).toEqual([NAME]);

    const after = fs.readFileSync(file, "utf8");
    expect(after).toContain('"typeErrors": "none"');
    expect(after).not.toContain("typeErrorCount");
    expect(after).not.toContain("typeErrorsTruncated");
    expect(after).not.toContain("filesNotTypeChecked");
  });

  test("writes every field when the clean check left a file unchecked", async ({ dir }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, recorded({ response: STATED, files: TREE }));
    const unchecked: Record<string, unknown> = {
      status: "warn",
      filesModified: ["src/a.ts"],
      typeErrors: [],
      typeErrorCount: 0,
      typeErrorsTruncated: false,
      filesNotTypeChecked: ["src/a.ts"],
    };
    const observed = new Map([[NAME, { response: unchecked, tree: TREE }]]);

    expect(writeApprovedResponses(dir, observed)).toEqual([NAME]);
    expect(fs.readFileSync(file, "utf8")).toBe(recorded({ response: unchecked, files: TREE }));
  });
});
