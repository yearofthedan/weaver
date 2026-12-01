import { describe, expect, it } from "vitest";
import { expandResponseSugar, scenarioFile } from "./scenario-schema.js";

const SUCCESS = { response: { status: "success" } };

/**
 * A parseable scenario, with the step list and outcome block overridable per case.
 *
 * Call sites say `outcome` so the format's `then` key appears once, here. A scenario is
 * never awaited, so being thenable is inert, and one suppression beats one per test.
 */
function scenarioOf(parts: { when?: unknown; outcome?: unknown } = {}): unknown {
  return {
    name: "a scenario",
    given: { files: { "a.ts": "" } },
    when: parts.when ?? [{ moveFile: { oldPath: "a.ts", newPath: "b.ts" } }],
    // biome-ignore lint/suspicious/noThenProperty: the Given/When/Then vocabulary of the format under test.
    then: "outcome" in parts ? parts.outcome : SUCCESS,
  };
}

describe("scenarioFile", () => {
  it("rejects a file with no scenarios, so an empty suite cannot pass silently", () => {
    expect(() => scenarioFile.parse({ scenarios: [] })).toThrow();
  });

  it("rejects a step declaring two methods, naming both", () => {
    const parse = () =>
      scenarioFile.parse({
        scenarios: [scenarioOf({ when: [{ moveFile: {}, renameSymbol: {} }] })],
      });

    expect(parse).toThrow(/exactly one method, got: moveFile, renameSymbol/);
  });

  it("accepts a sequence of steps, which is how state carried between calls is tested", () => {
    const file = scenarioFile.parse({
      scenarios: [
        scenarioOf({ when: [{ moveFile: {} }, { moveFile: {} }], outcome: { files: {} } }),
      ],
    });

    expect(file.scenarios[0].when).toHaveLength(2);
  });

  it("rejects a multi-step scenario that states a response, which could only be the last", () => {
    const parse = () =>
      scenarioFile.parse({
        scenarios: [scenarioOf({ when: [{ moveFile: {} }, { moveFile: {} }] })],
      });

    expect(parse).toThrow(/records the workspace, not one step's response/);
  });

  it("reads the workspace the case records, keyed by path", () => {
    const file = scenarioFile.parse({
      scenarios: [scenarioOf({ outcome: { ...SUCCESS, files: { "a.ts": "const a = 1;\n" } } })],
    });

    expect(file.scenarios[0].then.files).toEqual({ "a.ts": "const a = 1;\n" });
  });

  it("defaults the recorded workspace, so omitting `files` claims nothing is there", () => {
    const file = scenarioFile.parse({ scenarios: [scenarioOf()] });

    expect(file.scenarios[0].then.files).toEqual({});
  });

  it("rejects a scenario that states no response, the contract a consumer receives", () => {
    const parse = () => scenarioFile.parse({ scenarios: [scenarioOf({ outcome: { files: {} } })] });

    expect(parse).toThrow(/must state the response a consumer receives/);
  });

  it("keeps a scenario's description, which the runner puts in front of a failure", () => {
    const file = scenarioFile.parse({
      scenarios: [{ ...(scenarioOf() as object), description: "the stale path is deliberate" }],
    });

    expect(file.scenarios[0].description).toBe("the stale path is deliberate");
  });

  it("drops keys the schema does not declare instead of rejecting them", () => {
    const file = scenarioFile.parse({
      scenarios: [{ ...(scenarioOf() as object), invented: "ignored" }],
    });

    expect(file.scenarios[0]).not.toHaveProperty("invented");
  });
});

describe("expandResponseSugar", () => {
  it("expands `typeErrors: none` into the three fields a clean check returns", () => {
    expect(expandResponseSugar({ status: "success", typeErrors: "none" })).toEqual({
      status: "success",
      typeErrors: [],
      typeErrorCount: 0,
      typeErrorsTruncated: false,
    });
  });

  it("leaves a written-out typeErrors array alone", () => {
    const written = { status: "warn", typeErrors: [{ file: "a.ts" }], typeErrorCount: 1 };

    expect(expandResponseSugar(written)).toEqual(written);
  });

  it("leaves a response that never mentions typeErrors alone", () => {
    const written = { status: "error", error: "FILE_NOT_FOUND" };

    expect(expandResponseSugar(written)).toEqual(written);
  });
});
