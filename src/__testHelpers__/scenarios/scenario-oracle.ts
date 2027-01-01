import { expect } from "vite-plus/test";
import type { DispatchResponse } from "../../adapters/daemon/server/dispatcher.js";
import { expandResponseSugar } from "./scenario-schema.js";

export type Tree = Record<string, string>;

export function assertTree(after: Tree, expected: Tree): void {
  expect(after, "the workspace the run left behind").toEqual(expected);
}

export function assertResponseMatches(written: Record<string, unknown>, actual: unknown): void {
  expect(actual, "response").toEqual(expandResponseSugar(written));
}

export function assertStepSucceeded(method: string, result: DispatchResponse): void {
  expect(result.status, `step \`${method}\` status (${String(result.message ?? "")})`).not.toBe(
    "error",
  );
}

export function describeFailure(error: unknown, description: string | undefined): unknown {
  if (description === undefined || !(error instanceof Error)) return error;
  error.message = `${description}\n\n${error.message}`;
  return error;
}
