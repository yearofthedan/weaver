import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { fixtureTest as test } from "../../../__testHelpers__/helpers.js";
import { createWorkspaceRootCheck } from "./workspace-root-check.js";

describe("createWorkspaceRootCheck on a real directory", () => {
  function createRoot(parent: string): string {
    const root = path.join(parent, "workspace");
    fs.mkdirSync(root);
    return root;
  }

  test("is not gone when files inside the root change", ({ dir }) => {
    const root = createRoot(dir);
    const isGone = createWorkspaceRootCheck(root);

    fs.writeFileSync(path.join(root, "a.ts"), "");

    expect(isGone()).toBe(false);
  });

  test("is gone once the root is deleted", ({ dir }) => {
    const root = createRoot(dir);
    const isGone = createWorkspaceRootCheck(root);

    fs.rmSync(root, { recursive: true });

    expect(isGone()).toBe(true);
  });

  test("is gone once another directory is swapped in at the same path", ({ dir }) => {
    const root = createRoot(dir);
    const isGone = createWorkspaceRootCheck(root);

    fs.renameSync(root, path.join(dir, "moved"));
    fs.mkdirSync(root);

    expect(isGone()).toBe(true);
  });
});
