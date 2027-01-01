import { describe, expect, it } from "vite-plus/test";
import { readScenarioMarkdown, writeThen } from "./scenario-markdown.js";

const PATH = "cases/a-case.md";

const GIVEN = `## Given

\`\`\`ts a.ts
const a = 1;
\`\`\``;

const WHEN = `## When

\`\`\`sh
weaver move-file '{"oldPath": "a.ts", "newPath": "b.ts"}'
\`\`\``;

const THEN = `## Then

\`\`\`json
{}
\`\`\``;

function caseFrom(parts: {
  title?: string;
  given?: string;
  when?: string;
  thenSection?: string;
}): string {
  const sections = [
    parts.title ?? "# a case",
    parts.given ?? GIVEN,
    parts.when ?? WHEN,
    parts.thenSection ?? THEN,
  ].filter((section) => section !== "");
  return `${sections.join("\n\n")}\n`;
}

const CASE = caseFrom({});

describe("readScenarioMarkdown", () => {
  it("reads a well-formed case, so each refusal below differs in one part of it", () => {
    expect(readScenarioMarkdown(CASE, PATH)).toMatchObject({
      name: "a case",
      given: { files: { "a.ts": "const a = 1;\n" } },
      when: [{ moveFile: { oldPath: "a.ts", newPath: "b.ts" } }],
    });
  });

  it("reports a code block that is never closed, with the line it opened on", () => {
    const text = "```ts a.ts\nconst a = 1;\n";

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(
      `${PATH}:1: a code block is never closed`,
    );
  });

  it("refuses a block under `## Given` that does not name its file after the language", () => {
    const text = caseFrom({
      given: `## Given

\`\`\`
const a = 1;
\`\`\``,
    });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(
      `${PATH}: a block under \`## Given\` names its file after the language, such as: ts src/a.ts`,
    );
  });

  it("refuses the same file given twice, so one block cannot silently win", () => {
    const text = caseFrom({
      given: `## Given

\`\`\`ts a.ts
const a = 1;
\`\`\`

\`\`\`ts a.ts
const b = 2;
\`\`\``,
    });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(`${PATH}: a.ts is given twice`);
  });

  it("refuses a case with no `# ` heading to name it", () => {
    const text = caseFrom({ title: "" });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(`${PATH}: has no \`# <name>\` heading`);
  });

  it("refuses a case with no `## Given` section", () => {
    const text = caseFrom({ given: "" });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(`${PATH}: has no \`## Given\` section`);
  });

  it("refuses a case with no `## When` section", () => {
    const text = caseFrom({ when: "" });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(`${PATH}: has no \`## When\` section`);
  });

  it("refuses a case with no `## Then` section", () => {
    const text = caseFrom({ thenSection: "" });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(`${PATH}: has no \`## Then\` section`);
  });

  it("refuses a `## When` block that is not a `sh` block", () => {
    const text = caseFrom({
      when: `## When

\`\`\`ts
weaver move-file '{"oldPath": "a.ts", "newPath": "b.ts"}'
\`\`\``,
    });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(
      `${PATH}: a \`## When\` block holds a \`sh\` command, such as: weaver rename '{"file": "src/a.ts"}'`,
    );
  });

  it("refuses a `## When` block holding more than a weaver command", () => {
    const text = caseFrom({
      when: `## When

\`\`\`sh
mv a.ts b.ts
\`\`\``,
    });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(
      `${PATH}: a \`## When\` block holds one weaver command`,
    );
  });

  it("refuses a `## Then` block that neither states the response nor names a file", () => {
    const text = caseFrom({
      thenSection: `## Then

\`\`\`
{}
\`\`\``,
    });

    expect(() => readScenarioMarkdown(text, PATH)).toThrow(
      `${PATH}: a \`## Then\` block holds the response as a bare \`json\` block, or names its file after the language`,
    );
  });
});

describe("writeThen", () => {
  it("refuses a case with no `## Then` section to write into", () => {
    expect(() => writeThen("# a case\n\n## When\n\nnothing yet\n", PATH, { files: {} })).toThrow(
      `${PATH}: has no \`## Then\` section`,
    );
  });

  it("reprints the section as the response followed by every file, sorted", () => {
    const written = writeThen(caseFrom({}), PATH, {
      response: { status: "success" },
      files: { "b.ts": "const b = 2;\n", "a.ts": "const a = 1;\n" },
    });

    expect(written.indexOf("```ts a.ts")).toBeLessThan(written.indexOf("```ts b.ts"));
    expect(readScenarioMarkdown(written, PATH)).toMatchObject({
      // oxlint-disable-next-line unicorn/no-thenable -- the Given/When/Then vocabulary of the format under test.
      then: {
        response: { status: "success" },
        files: { "a.ts": "const a = 1;\n", "b.ts": "const b = 2;\n" },
      },
    });
  });

  it("reads back an empty file and a file holding one blank line as the contents written", () => {
    const written = writeThen(caseFrom({}), PATH, { files: { "empty.ts": "", "blank.ts": "\n" } });

    expect(readScenarioMarkdown(written, PATH)).toMatchObject({
      // oxlint-disable-next-line unicorn/no-thenable -- the Given/When/Then vocabulary of the format under test.
      then: { files: { "empty.ts": "", "blank.ts": "\n" } },
    });
  });

  it("leaves out the response block for a case that states none", () => {
    const written = writeThen(caseFrom({}), PATH, { files: { "a.ts": "const a = 1;\n" } });

    expect(written).not.toContain("```json");
    expect(readScenarioMarkdown(written, PATH)).toMatchObject({
      // oxlint-disable-next-line unicorn/no-thenable -- the Given/When/Then vocabulary of the format under test.
      then: { files: { "a.ts": "const a = 1;\n" } },
    });
  });
});
