import { describe, expect, it } from "vitest";
import { fixtureTest as test } from "../helpers.js";
import {
  assertResponseMatches,
  assertStepSucceeded,
  assertTree,
  describeFailure,
  type Tree,
} from "./scenario-oracle.js";
import { executeScenario } from "./scenario-runner.js";
import type { Scenario, ScenarioFile } from "./scenario-schema.js";

/**
 * The scenario harness is a shared oracle: if its comparison is wrong, every scenario can
 * pass for the wrong reason. Its assertions are pure functions of the values they judge,
 * so most cases state one wrong contract about a known workspace change and watch the
 * oracle reject it — no project, no dispatch.
 */

/**
 * The workspace the cases judge: src/utils.ts imported once from src/main.ts, with a
 * tsconfig beside them.
 */
const BEFORE: Tree = {
  "tsconfig.json": `{ "compilerOptions": { "strict": true }, "include": ["src/**/*.ts"] }
`,
  "src/main.ts": `import { greetUser } from "./utils";

console.log(greetUser("World"));
`,
  "src/utils.ts": `export function greetUser(name: string): string {
  return \`Hello, \${name}\`;
}
`,
};

/** What moving src/utils.ts to lib/utils.ts leaves behind, the importer rewritten. */
const AFTER: Tree = {
  "tsconfig.json": BEFORE["tsconfig.json"],
  "lib/utils.ts": BEFORE["src/utils.ts"],
  "src/main.ts": `import { greetUser } from "../lib/utils";

console.log(greetUser("World"));
`,
};

/** The response the dispatcher really returns for that move, in the sugar form files write. */
const WRITTEN_RESPONSE: Record<string, unknown> = {
  status: "success",
  typeErrors: "none",
  filesModified: ["src/main.ts", "lib/utils.ts"],
  filesSkipped: [],
  oldPath: "src/utils.ts",
  newPath: "lib/utils.ts",
};

/** The same response already scrubbed of the temp root, as the executor passes it in. */
const SCRUBBED_RESPONSE = {
  status: "success",
  typeErrors: [],
  typeErrorCount: 0,
  typeErrorsTruncated: false,
  filesModified: ["src/main.ts", "lib/utils.ts"],
  filesSkipped: [],
  oldPath: "src/utils.ts",
  newPath: "lib/utils.ts",
};

function failureOf(assert: () => void): string {
  try {
    assert();
  } catch (err) {
    return (err as Error).message;
  }
  throw new Error("the oracle accepted a contract it should have rejected");
}

describe("tree contract", () => {
  it("passes when the workspace is exactly what the case records", () => {
    assertTree(AFTER, AFTER);
    assertTree({}, {});
  });

  it("rejects a workspace whose file content differs", () => {
    expect(() => assertTree(AFTER, BEFORE)).toThrow();
  });

  it("rejects a record that names a file the run never made, or leaves one out", () => {
    expect(() => assertTree(AFTER, { ...AFTER, "src/extra.ts": "const a = 1;\n" })).toThrow();
    expect(() => assertTree({ ...AFTER, "src/extra.ts": "const a = 1;\n" }, AFTER)).toThrow();
  });
});

describe("response contract", () => {
  it("passes when the written block, sugar expanded, is exactly what was returned", () => {
    assertResponseMatches(WRITTEN_RESPONSE, SCRUBBED_RESPONSE);
  });

  it("rejects a written response whose field value is wrong", () => {
    const message = failureOf(() =>
      assertResponseMatches({ ...WRITTEN_RESPONSE, status: "warn" }, SCRUBBED_RESPONSE),
    );

    expect(message).toContain("response:");
    expect(message).toContain("warn");
  });

  it("rejects a written response that omits a field the dispatcher returns", () => {
    const { typeErrors: _sugar, ...omitted } = WRITTEN_RESPONSE;

    const message = failureOf(() => assertResponseMatches(omitted, SCRUBBED_RESPONSE));

    // Exact equality is what stops a consumer-visible field being dropped unnoticed.
    expect(message).toContain("response:");
    expect(message).toContain("to deeply equal");
  });

  it("rejects a written response carrying a field the dispatcher never returns", () => {
    const message = failureOf(() =>
      assertResponseMatches({ ...WRITTEN_RESPONSE, invented: true }, SCRUBBED_RESPONSE),
    );

    expect(message).toContain("response:");
  });
});

describe("step status", () => {
  it("rejects an `error` status, naming the step and its message", () => {
    const message = failureOf(() =>
      assertStepSucceeded("moveFile", {
        status: "error",
        error: "FILE_NOT_FOUND",
        message: "File not found: src/missing.ts",
      }),
    );

    expect(message).toContain("step `moveFile` status");
    expect(message).toContain("File not found: src/missing.ts");
  });

  it("passes `success`", () => {
    assertStepSucceeded("moveFile", { status: "success" });
  });

  it("passes `warn`, a success that also reported a type error", () => {
    assertStepSucceeded("moveFile", { status: "warn", typeErrorCount: 1 });
  });
});

describe("failure description", () => {
  it("puts the description in front of the failure, so a deliberate expectation reads as one", () => {
    const error = new Error("the workspace the run left behind");

    const described = describeFailure(error, "the stale path is expected");

    expect(described).toBe(error);
    expect(error.message).toBe("the stale path is expected\n\nthe workspace the run left behind");
  });

  it("leaves the failure alone when there is no description", () => {
    const error = new Error("the workspace the run left behind");

    const returned = describeFailure(error, undefined);

    expect(returned).toBe(error);
    expect(error.message).toBe("the workspace the run left behind");
  });

  it("returns a non-Error failure unchanged", () => {
    expect(describeFailure("something threw", "a description")).toBe("something threw");
  });
});

/**
 * A scenario over the shared workspace, with the step list and outcome block per case.
 *
 * Call sites say `outcome` so the format's `then` key appears once, here. A scenario is
 * never awaited, so being thenable is inert, and one suppression beats one per case.
 */
function scenarioOf(parts: {
  name: string;
  description?: string;
  when: Scenario["when"];
  outcome: Scenario["then"];
}): Scenario {
  return {
    name: parts.name,
    description: parts.description,
    given: { files: BEFORE },
    when: parts.when,
    // biome-ignore lint/suspicious/noThenProperty: the Given/When/Then vocabulary of the format under test.
    then: parts.outcome,
  };
}

function scenarioFileOf(scenario: Scenario): ScenarioFile {
  return { scenarios: [scenario] };
}

describe("executor wiring", () => {
  test("scrubs the temp root so a passing response reads as workspace-relative", async ({
    dir,
  }) => {
    const file = scenarioFileOf(
      scenarioOf({
        name: "a single move with its response stated",
        when: [{ moveFile: { oldPath: "src/utils.ts", newPath: "lib/utils.ts" } }],
        outcome: { response: WRITTEN_RESPONSE, files: AFTER },
      }),
    );

    await expect(executeScenario(file.scenarios[0], dir)).resolves.toMatchObject({
      response: SCRUBBED_RESPONSE,
    });
  });

  test("puts the description in front of the failure, so a deliberate expectation reads as one", async ({
    dir,
  }) => {
    const file = scenarioFileOf(
      scenarioOf({
        name: "a deliberately wrong expectation",
        description: "the scan never considers this specifier, so the stale path is expected",
        when: [{ moveFile: { oldPath: "src/utils.ts", newPath: "lib/utils.ts" } }],
        outcome: { response: WRITTEN_RESPONSE, files: BEFORE },
      }),
    );

    // The move happens, so the recorded tree is wrong; the description leads the failure.
    const execution = executeScenario(file.scenarios[0], dir);

    await expect(execution).rejects.toThrow(/^the scan never considers this specifier/);
    await expect(execution).rejects.toThrow("the workspace the run left behind");
  });

  test("runs every step of a sequence and judges the net tree, since no step states a response", async ({
    dir,
  }) => {
    const file = scenarioFileOf(
      scenarioOf({
        name: "two moves in turn",
        when: [
          { moveFile: { oldPath: "src/utils.ts", newPath: "lib/utils.ts" } },
          { moveFile: { oldPath: "lib/utils.ts", newPath: "dist/utils.ts" } },
        ],
        outcome: {
          files: {
            "tsconfig.json": BEFORE["tsconfig.json"],
            "dist/utils.ts": BEFORE["src/utils.ts"],
            "src/main.ts": `import { greetUser } from "../dist/utils";

console.log(greetUser("World"));
`,
          },
        },
      }),
    );

    await expect(executeScenario(file.scenarios[0], dir)).resolves.toMatchObject({
      response: { status: "success" },
    });
  });

  test("stops a sequence at the first step that fails, naming it", async ({ dir }) => {
    const file = scenarioFileOf(
      scenarioOf({
        name: "a second move that finds no file",
        when: [
          { moveFile: { oldPath: "src/utils.ts", newPath: "lib/utils.ts" } },
          { moveFile: { oldPath: "src/missing.ts", newPath: "lib/missing.ts" } },
        ],
        outcome: { files: {} },
      }),
    );

    const execution = executeScenario(file.scenarios[0], dir);

    // The dispatcher's message carries the absolute path; the tail names the file.
    await expect(execution).rejects.toThrow("step `moveFile` status");
    await expect(execution).rejects.toThrow("src/missing.ts");
  });

  test("rejects a stated response that is not what the dispatcher returned", async ({ dir }) => {
    const file = scenarioFileOf(
      scenarioOf({
        name: "a move whose stated response gets the status wrong",
        when: [{ moveFile: { oldPath: "src/utils.ts", newPath: "lib/utils.ts" } }],
        outcome: {
          response: { ...WRITTEN_RESPONSE, status: "warn" },
          files: AFTER,
        },
      }),
    );

    const execution = executeScenario(file.scenarios[0], dir);

    // The tree is right, so only the response assertion can catch the wrong status.
    await expect(execution).rejects.toThrow("response:");
    await expect(execution).rejects.toThrow("warn");
  });

  test("leaves the parsed scenario untouched when a nested path param resolves", async ({
    dir,
  }) => {
    const rewritten = `export function greetUser(name: string): string {
  return \`Hi, \${name}\`;
}
`;
    const file = scenarioFileOf(
      scenarioOf({
        name: "a surgical edit naming its file relatively",
        when: [
          {
            replaceText: {
              edits: [{ file: "src/utils.ts", line: 2, col: 11, oldText: "Hello", newText: "Hi" }],
            },
          },
        ],
        outcome: {
          response: {
            status: "success",
            filesModified: ["src/utils.ts"],
            replacementCount: 1,
            typeErrors: "none",
          },
          files: { ...BEFORE, "src/utils.ts": rewritten },
        },
      }),
    );

    await executeScenario(file.scenarios[0], dir);

    // Resolution rewrites the value it resolves, so the step must be copied before it runs: the
    // parsed file is shared by the whole suite, and a second run would carry this run's root.
    expect(file.scenarios[0].when).toEqual([
      {
        replaceText: {
          edits: [{ file: "src/utils.ts", line: 2, col: 11, oldText: "Hello", newText: "Hi" }],
        },
      },
    ]);
  });

  test("records a run the case has not caught up with, when approving", async ({ dir }) => {
    const file = scenarioFileOf(
      scenarioOf({
        name: "a move whose recorded tree is stale",
        when: [{ moveFile: { oldPath: "src/utils.ts", newPath: "lib/utils.ts" } }],
        outcome: { response: WRITTEN_RESPONSE, files: BEFORE },
      }),
    );

    // Approving records what the run did, so neither half of `## Then` is compared.
    await expect(executeScenario(file.scenarios[0], dir, { approve: true })).resolves.toMatchObject(
      {
        tree: AFTER,
      },
    );
  });
});
