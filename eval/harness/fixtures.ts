import * as path from "node:path";
import { readFileOrThrow } from "./read-file.js";

export const FIXTURES_DIR = path.resolve(import.meta.dirname, "../fixtures");

export function operationToSubcommand(operation: string): string {
  return operation.replace(/([A-Z])/g, (m) => `-${m.toLowerCase()}`);
}

export function loadFixture(name: string): string {
  const fixturePath = path.join(FIXTURES_DIR, name);
  return readFileOrThrow(
    fixturePath,
    `Case table references fixture "${name}" but ${fixturePath} does not exist`,
  );
}
