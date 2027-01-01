import { describe, expect, it } from "vite-plus/test";
import { createWorkspaceRootCheck } from "./workspace-root-check.js";

describe("createWorkspaceRootCheck", () => {
  function harness(inode: number) {
    const state: { stat: () => { ino: number } | undefined } = { stat: () => ({ ino: inode }) };
    const statted: string[] = [];
    const isGone = createWorkspaceRootCheck("/workspace", (root) => {
      statted.push(root);
      return state.stat();
    });
    return { state, statted, isGone };
  }

  it("is not gone while the root keeps the inode it had at startup", () => {
    const { isGone, statted } = harness(42);

    expect(isGone()).toBe(false);
    expect(isGone()).toBe(false);
    expect(statted).toEqual(["/workspace", "/workspace", "/workspace"]);
  });

  it("is gone when the root no longer exists", () => {
    const { state, isGone } = harness(42);

    state.stat = () => undefined;

    expect(isGone()).toBe(true);
  });

  it("is gone when another directory stands at the same path", () => {
    const { state, isGone } = harness(42);

    state.stat = () => ({ ino: 43 });

    expect(isGone()).toBe(true);
  });

  it("is not gone when the root cannot be read for another reason", () => {
    const { state, isGone } = harness(42);

    state.stat = () => {
      throw new Error("EACCES: permission denied");
    };

    expect(isGone()).toBe(false);
  });
});
