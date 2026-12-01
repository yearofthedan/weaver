import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { fixtureTest as test } from "../helpers.js";
import { writeApprovedResponses } from "./scenario-approve.js";
import { expandResponseSugar } from "./scenario-schema.js";

const FILE = `fixtures:
  a-project:
    files:
      tsconfig.json: '{}'

scenarios:
  - name: the move whose response the run disagreed with
    given: a-project
    when:
      - moveFile: { oldPath: src/a.ts, newPath: lib/a.ts }
    then:
      response:
        status: success
        filesModified: [src/a.ts]
        typeErrors: none
      files:
        moved:
          src/a.ts: lib/a.ts

  - name: a second move the run agreed with
    given: a-project
    when:
      - moveFile: { oldPath: src/b.ts, newPath: lib/b.ts }
    then:
      response:
        status: success
        filesModified: [src/b.ts]
        typeErrors: none
      files:
        moved:
          src/b.ts: lib/b.ts

  - name: two moves in turn, which state no response
    given: a-project
    when:
      - moveFile: { oldPath: src/c.ts, newPath: lib/c.ts }
      - moveFile: { oldPath: lib/c.ts, newPath: dist/c.ts }
    then:
      files:
        moved:
          src/c.ts: dist/c.ts
`;

const DISAGREED = "the move whose response the run disagreed with";
const SECOND_SCENARIO = "  - name: a second move the run agreed with";

const ORIGINAL_BLOCK = `        status: success
        filesModified: [src/a.ts]
        typeErrors: none`;

const WARN_RESPONSE: Record<string, unknown> = {
  status: "warn",
  filesModified: ["src/a.ts"],
  typeErrors: [{ file: "src/a.ts", line: 1, message: "boom" }],
  typeErrorCount: 1,
  typeErrorsTruncated: false,
};

const WARN_BLOCK = `        status: warn
        filesModified:
          - src/a.ts
        typeErrors:
          - file: src/a.ts
            line: 1
            message: boom
        typeErrorCount: 1
        typeErrorsTruncated: false`;

const MARKDOWN_NAME = "the move whose response the run disagreed with";

function markdownCase(response: Record<string, unknown>): string {
  return `# ${MARKDOWN_NAME}

## Given

a project with one file

\`\`\`ts src/a.ts
const a = 1;
\`\`\`

## When

\`\`\`sh
weaver move-file '{"oldPath": "src/a.ts", "newPath": "lib/a.ts"}'
\`\`\`

## Then

\`\`\`json
${JSON.stringify(response, null, 2)}
\`\`\`

\`\`\`ts src/a.ts
const a = 1;
\`\`\`

Unchanged: tsconfig.json
`;
}

const MARKDOWN_STATED = { status: "success", filesModified: ["src/a.ts"], typeErrors: "none" };

function seed(dir: string): string {
  const file = path.join(dir, "x.scenarios.yaml");
  fs.writeFileSync(file, FILE);
  return file;
}

function cleanTypeCheck(filesModified: string[]): Record<string, unknown> {
  return {
    status: "success",
    filesModified,
    typeErrors: [],
    typeErrorCount: 0,
    typeErrorsTruncated: false,
  };
}

describe("response approval", () => {
  test("records a response the run disagreed with, leaving the rest of the file as it was", async ({
    dir,
  }) => {
    const file = seed(dir);

    expect(writeApprovedResponses(file, new Map([[DISAGREED, WARN_RESPONSE]]))).toEqual([
      DISAGREED,
    ]);

    const after = fs.readFileSync(file, "utf8");
    expect(after).toBe(FILE.replace(ORIGINAL_BLOCK, WARN_BLOCK));
    expect(after.slice(after.indexOf(SECOND_SCENARIO))).toBe(
      FILE.slice(FILE.indexOf(SECOND_SCENARIO)),
    );
  });

  test("leaves a scenario alone when the response it states is what the run observed", async ({
    dir,
  }) => {
    const file = seed(dir);
    const stated = { status: "success", filesModified: ["src/a.ts"], typeErrors: "none" };
    const observed = new Map<string, unknown>([[DISAGREED, expandResponseSugar(stated)]]);

    expect(writeApprovedResponses(file, observed)).toEqual([]);
    expect(fs.readFileSync(file, "utf8")).toBe(FILE);
  });

  test("writes the clean type check back as the `none` sugar", async ({ dir }) => {
    const file = seed(dir);
    const observed = new Map<string, unknown>([
      [DISAGREED, { ...cleanTypeCheck(["src/a.ts"]), nameMatches: [] }],
    ]);

    expect(writeApprovedResponses(file, observed)).toEqual([DISAGREED]);

    const after = fs.readFileSync(file, "utf8");
    expect(after).toContain("typeErrors: none");
    expect(after).not.toContain("typeErrorCount");
    expect(after).not.toContain("typeErrorsTruncated");
  });

  test("leaves the file untouched when the run played no scenario from it", async ({ dir }) => {
    const file = seed(dir);

    expect(writeApprovedResponses(file, new Map())).toEqual([]);
    expect(fs.readFileSync(file, "utf8")).toBe(FILE);
  });

  test("records a response into a markdown case, leaving the rest of the file as it was", async ({
    dir,
  }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, markdownCase(MARKDOWN_STATED));

    expect(writeApprovedResponses(file, new Map([[MARKDOWN_NAME, WARN_RESPONSE]]))).toEqual([
      MARKDOWN_NAME,
    ]);

    const after = fs.readFileSync(file, "utf8");
    expect(after).toBe(markdownCase(WARN_RESPONSE));
    expect(after).toContain("Unchanged: tsconfig.json");
  });

  test("leaves a markdown case alone when the response it states is what the run observed", async ({
    dir,
  }) => {
    const file = path.join(dir, "a-case.md");
    fs.writeFileSync(file, markdownCase(MARKDOWN_STATED));
    const observed = new Map<string, unknown>([
      [MARKDOWN_NAME, expandResponseSugar(MARKDOWN_STATED)],
    ]);

    expect(writeApprovedResponses(file, observed)).toEqual([]);
    expect(fs.readFileSync(file, "utf8")).toBe(markdownCase(MARKDOWN_STATED));
  });
});
