import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createWorkspaceRootCheck } from "./workspace-root-check.js";

describe("createWorkspaceRootCheck on a real directory", () => {
  let parent: string;
  let root: string;

  beforeEach(() => {
    parent = fs.mkdtempSync(path.join(os.tmpdir(), "weaver-root-check-"));
    root = path.join(parent, "workspace");
    fs.mkdirSync(root);
  });

  afterEach(() => {
    fs.rmSync(parent, { recursive: true, force: true });
  });

  it("is not gone when files inside the root change", () => {
    const isGone = createWorkspaceRootCheck(root);

    fs.writeFileSync(path.join(root, "a.ts"), "");

    expect(isGone()).toBe(false);
  });

  it("is gone once the root is deleted", () => {
    const isGone = createWorkspaceRootCheck(root);

    fs.rmSync(root, { recursive: true });

    expect(isGone()).toBe(true);
  });

  it("is gone once another directory is swapped in at the same path", () => {
    const isGone = createWorkspaceRootCheck(root);

    fs.renameSync(root, path.join(parent, "moved"));
    fs.mkdirSync(root);

    expect(isGone()).toBe(true);
  });
});
