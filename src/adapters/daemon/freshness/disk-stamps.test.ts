import { describe, expect, it, vi } from "vite-plus/test";
import { InMemoryFileSystem } from "../../../ports/__testHelpers__/in-memory-filesystem.js";
import { createDiskStamps } from "./disk-stamps.js";

const FILE = "/w/a.ts";

function setup() {
  const fs = new InMemoryFileSystem();
  const stamps = createDiskStamps(fs, (path) => path.endsWith(".ts"));
  return { fs, stamps };
}

function setupRecorded() {
  const { fs, stamps } = setup();
  fs.writeFile(FILE, "one");
  stamps.record(FILE);
  return { fs, stamps };
}

describe("createDiskStamps", () => {
  describe("takeChange", () => {
    it("reports a path it has never recorded, once", () => {
      const { fs, stamps } = setup();
      fs.writeFile(FILE, "one");

      expect(stamps.takeChange(FILE)).toBe(true);
      expect(stamps.takeChange(FILE)).toBe(false);
    });

    it("reports nothing for a file untouched since it was recorded", () => {
      const { stamps } = setupRecorded();

      expect(stamps.takeChange(FILE)).toBe(false);
    });

    it("reports a removal, once", () => {
      const { fs, stamps } = setupRecorded();
      fs.unlink(FILE);

      expect(stamps.takeChange(FILE)).toBe(true);
      expect(stamps.takeChange(FILE)).toBe(false);
    });

    it("reports a file that has come back since it was recorded as missing", () => {
      const { fs, stamps } = setup();
      stamps.record(FILE);
      fs.writeFile(FILE, "one");

      expect(stamps.takeChange(FILE)).toBe(true);
    });

    it("counts a file it cannot stat as missing", () => {
      const { fs, stamps } = setupRecorded();
      vi.spyOn(fs, "stat").mockImplementation(() => {
        throw new Error("EACCES: permission denied");
      });

      expect(stamps.takeChange(FILE)).toBe(true);
      expect(stamps.isPresent(FILE)).toBe(false);
    });

    it.each([
      ["mtimeMs", { mtimeMs: 2, size: 3, ino: 7 }],
      ["size", { mtimeMs: 1, size: 4, ino: 7 }],
      ["ino", { mtimeMs: 1, size: 3, ino: 8 }],
    ])("reports a file when only its %s differs, once", (_field, changed) => {
      const { fs, stamps } = setup();
      const stat = vi.spyOn(fs, "stat");
      stat.mockReturnValue({ isDirectory: () => false, mtimeMs: 1, size: 3, ino: 7 });
      stamps.record(FILE);
      stat.mockReturnValue({ isDirectory: () => false, ...changed });

      expect(stamps.takeChange(FILE)).toBe(true);
      expect(stamps.takeChange(FILE)).toBe(false);
    });
  });

  it("forgets a change once the path is recorded again", () => {
    const { fs, stamps } = setupRecorded();
    fs.writeFile(FILE, "two");
    stamps.record(FILE);

    expect(stamps.takeChange(FILE)).toBe(false);
  });

  it("lists every recorded path, a missing one included, whether recorded or taken", () => {
    const { fs, stamps } = setupRecorded();
    fs.writeFile("/w/taken.ts", "one");
    stamps.takeChange("/w/taken.ts");
    stamps.record("/w/missing.ts");

    expect(stamps.paths()).toEqual(["/w/a.ts", "/w/taken.ts", "/w/missing.ts"]);
  });

  it("says whether a path was on disk when last recorded, not whether it is now", () => {
    const { fs, stamps } = setupRecorded();
    stamps.record("/w/missing.ts");
    fs.unlink(FILE);

    expect(stamps.isPresent(FILE)).toBe(true);
    expect(stamps.isPresent("/w/missing.ts")).toBe(false);
  });

  it("ignores an untracked path, whether recorded or changed", () => {
    const { fs, stamps } = setup();
    fs.writeFile("/w/readme.md", "one");
    stamps.record("/w/readme.md");
    fs.writeFile("/w/readme.md", "two");

    expect(stamps.takeChange("/w/readme.md")).toBe(false);
    expect(stamps.paths()).toEqual([]);
  });
});
