import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { readBuildId } from "./build-id.js";

const mockStatSync = vi.fn();

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return { ...actual, statSync: (...args: unknown[]) => mockStatSync(...args) };
});

describe("readBuildId", () => {
  beforeEach(() => {
    mockStatSync.mockReset();
  });

  it("returns the entry file's modification time", () => {
    mockStatSync.mockReturnValue({ mtimeMs: 1700000000000 });

    expect(readBuildId()).toBe(1700000000000);
  });

  it("returns null when the entry cannot be read", () => {
    mockStatSync.mockImplementation(() => {
      throw new Error("ENOENT");
    });

    expect(readBuildId()).toBeNull();
  });
});
