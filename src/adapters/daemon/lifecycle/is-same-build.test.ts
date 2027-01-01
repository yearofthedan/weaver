import { describe, expect, it } from "vite-plus/test";
import { isSameBuild } from "./is-same-build.js";

describe("isSameBuild", () => {
  it.each([
    { daemon: 1700000000000, local: 1700000000000, same: true, desc: "same build on both sides" },
    {
      daemon: 1700000000000,
      local: 1700000000001,
      same: false,
      desc: "daemon on a different build",
    },
    { daemon: 0, local: 0, same: true, desc: "an epoch mtime, which is a real value" },
    { daemon: null, local: null, same: true, desc: "neither side running a build" },
    { daemon: 1700000000000, local: null, same: false, desc: "only the daemon on a build" },
    { daemon: null, local: 1700000000000, same: false, desc: "only this side on a build" },
    { daemon: undefined, local: 1700000000000, same: false, desc: "a daemon omitting the field" },
    { daemon: "1700000000000", local: 1700000000000, same: false, desc: "a non-numeric build id" },
  ])("$desc", ({ daemon, local, same }) => {
    expect(isSameBuild(daemon, local)).toBe(same);
  });
});
