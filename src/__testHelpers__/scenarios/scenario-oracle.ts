import { expect } from "vitest";
import type { DispatchResponse } from "../../daemon/dispatcher.js";
import { expandResponseSugar } from "./scenario-schema.js";

export type Tree = Record<string, string>;

/**
 * The whole workspace the run left behind, against the one the case records. Comparing
 * the two maps rather than a set of claims means a file nobody thought about — created,
 * deleted or rewritten — fails here, and the diff names it.
 */
export function assertTree(after: Tree, expected: Tree): void {
  expect(after, "the workspace the run left behind").toEqual(expected);
}

/**
 * Exact equality against the response a scenario documents, so a field appearing that the
 * file does not mention fails here — the one place per operation that has to be looked at
 * when the shape a consumer receives grows.
 */
export function assertResponseMatches(written: Record<string, unknown>, actual: unknown): void {
  expect(actual, "response").toEqual(expandResponseSugar(written));
}

/**
 * A step in a sequence carries no stated response, so the only thing holding it is that it
 * worked. `warn` is a success that also reported a type error, which a scenario is free to
 * end in; `error` means the run stopped being the one the scenario describes.
 */
export function assertStepSucceeded(method: string, result: DispatchResponse): void {
  expect(result.status, `step \`${method}\` status (${String(result.message ?? "")})`).not.toBe(
    "error",
  );
}

/**
 * Lead a failure with the scenario's own account of itself. A case pinning behaviour we
 * know is wrong expects content that looks like a bug, so without this the next reader
 * has to find the file to learn the expectation is deliberate.
 */
export function describeFailure(error: unknown, description: string | undefined): unknown {
  if (description === undefined || !(error instanceof Error)) return error;
  error.message = `${description}\n\n${error.message}`;
  return error;
}
