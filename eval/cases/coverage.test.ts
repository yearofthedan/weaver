import { readdirSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { OPERATION_SPECS } from "../../src/adapters/daemon/server/operation-specs.js";
import { FIXTURES_DIR, operationToSubcommand } from "../harness/fixtures.js";
import { CASES, isFrontLoadedCase } from "./cases.js";

const OPERATION_NAMES = Object.keys(OPERATION_SPECS);

const commandCases = CASES.filter(isFrontLoadedCase);
const commandSubcommands = new Set(commandCases.map((c) => c.expect.command));

describe("eval case coverage", () => {
  describe("operation coverage", () => {
    it.each(OPERATION_NAMES)(
      "operation %s has at least one command-stage case",
      (operationName) => {
        const expectedSubcommand = operationToSubcommand(operationName);
        expect(
          commandSubcommands.has(expectedSubcommand),
          `No command-stage case for operation "${operationName}" (subcommand: "${expectedSubcommand}"). Add a case to eval/cases/cases.ts.`,
        ).toBe(true);
      },
    );
  });

  describe("fixture coverage", () => {
    const fixtureOperations = readdirSync(FIXTURES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""));

    it.each(OPERATION_NAMES)("operation %s has a fixture", (operationName) => {
      expect(
        fixtureOperations,
        `Operation "${operationName}" has no eval/fixtures/${operationName}.json. Add one — the command and two-step lanes need a weaver-shaped fixture for every operation.`,
      ).toContain(operationName);
    });

    it.each(fixtureOperations)(
      "fixture %s.json corresponds to a registered operation",
      (fixtureName) => {
        expect(
          fixtureCorrespondsToOperation(fixtureName),
          `Fixture ${fixtureName}.json has no registered operation and is not a focused variant of one (an "<operation>-<detail>" name). Remove the fixture or register the operation.`,
        ).toBe(true);
      },
    );

    it("accepts an exact operation name", () => {
      expect(fixtureCorrespondsToOperation("rename")).toBe(true);
    });

    it("accepts a focused variant of a registered operation", () => {
      expect(fixtureCorrespondsToOperation("searchText-userId")).toBe(true);
    });

    it("rejects a name with no registered operation, exact or as a prefix", () => {
      expect(fixtureCorrespondsToOperation("totallyUnregisteredOperation")).toBe(false);
    });
  });
});

function fixtureCorrespondsToOperation(fixtureName: string): boolean {
  return (
    OPERATION_NAMES.includes(fixtureName) ||
    OPERATION_NAMES.some((operation) => fixtureName.startsWith(`${operation}-`))
  );
}
