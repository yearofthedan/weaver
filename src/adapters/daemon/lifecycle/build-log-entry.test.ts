import { describe, expect, it } from "vite-plus/test";
import { buildLogEntry } from "./build-log-entry.js";

describe("buildLogEntry", () => {
  it("counts the modified files of a write", () => {
    expect(
      buildLogEntry("rename", 42, { status: "warn", filesModified: ["/w/a.ts", "/w/b.ts"] }),
    ).toEqual({
      ts: expect.any(String),
      method: "rename",
      durationMs: 42,
      status: "warn",
      filesModified: 2,
    });
  });

  it("leaves the count out for a method that does not write", () => {
    expect(
      buildLogEntry("searchText", 7, { status: "success", filesModified: ["/w/a.ts"] }),
    ).toEqual({ ts: expect.any(String), method: "searchText", durationMs: 7, status: "success" });
  });

  it("carries an error's code, message and stack", () => {
    expect(
      buildLogEntry("rename", 3, {
        status: "error",
        error: "INTERNAL_ERROR",
        message: "boom",
        stack: "at x",
      }),
    ).toEqual({
      ts: expect.any(String),
      method: "rename",
      durationMs: 3,
      status: "error",
      error: "INTERNAL_ERROR",
      message: "boom",
      stack: "at x",
    });
  });
});
