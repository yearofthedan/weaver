import { describe, expect, it } from "vite-plus/test";
import type { FileTextEdit } from "../../operations/engine.js";
import { mergeFileEdits } from "./merge-file-edits.js";

describe("mergeFileEdits", () => {
  describe("disjoint target files", () => {
    it("produces one entry per distinct target file", () => {
      const editSet1: FileTextEdit[] = [
        {
          fileName: "/src/a.ts",
          textChanges: [{ span: { start: 10, length: 5 }, newText: "newA" }],
        },
      ];
      const editSet2: FileTextEdit[] = [
        {
          fileName: "/src/b.ts",
          textChanges: [{ span: { start: 20, length: 3 }, newText: "newB" }],
        },
      ];

      const result = mergeFileEdits([editSet1, editSet2]);

      expect(result).toHaveLength(2);
      const fileA = result.find((e) => e.fileName === "/src/a.ts");
      const fileB = result.find((e) => e.fileName === "/src/b.ts");
      expect(fileA?.textChanges).toEqual([{ span: { start: 10, length: 5 }, newText: "newA" }]);
      expect(fileB?.textChanges).toEqual([{ span: { start: 20, length: 3 }, newText: "newB" }]);
    });
  });

  describe("same target file in multiple edit sets", () => {
    it("merges textChanges arrays for the same target file", () => {
      const editSet1: FileTextEdit[] = [
        {
          fileName: "/src/importer.ts",
          textChanges: [{ span: { start: 5, length: 10 }, newText: "first" }],
        },
      ];
      const editSet2: FileTextEdit[] = [
        {
          fileName: "/src/importer.ts",
          textChanges: [{ span: { start: 50, length: 8 }, newText: "second" }],
        },
      ];

      const result = mergeFileEdits([editSet1, editSet2]);

      expect(result).toHaveLength(1);
      expect(result[0].fileName).toBe("/src/importer.ts");
      expect(result[0].textChanges).toHaveLength(2);
      expect(result[0].textChanges).toContainEqual({
        span: { start: 5, length: 10 },
        newText: "first",
      });
      expect(result[0].textChanges).toContainEqual({
        span: { start: 50, length: 8 },
        newText: "second",
      });
    });

    it("removes duplicate spans when multiple edit sets produce the same change", () => {
      const duplicateChange = { span: { start: 5, length: 10 }, newText: "same" };
      const editSet1: FileTextEdit[] = [
        { fileName: "/src/importer.ts", textChanges: [duplicateChange] },
      ];
      const editSet2: FileTextEdit[] = [
        { fileName: "/src/importer.ts", textChanges: [duplicateChange] },
      ];

      const result = mergeFileEdits([editSet1, editSet2]);

      expect(result).toHaveLength(1);
      expect(result[0].textChanges).toHaveLength(1);
      expect(result[0].textChanges[0]).toEqual(duplicateChange);
    });

    it("keeps distinct changes that differ only in newText at the same span", () => {
      const editSet1: FileTextEdit[] = [
        {
          fileName: "/src/importer.ts",
          textChanges: [{ span: { start: 5, length: 10 }, newText: "a" }],
        },
      ];
      const editSet2: FileTextEdit[] = [
        {
          fileName: "/src/importer.ts",
          textChanges: [{ span: { start: 5, length: 10 }, newText: "b" }],
        },
      ];

      const result = mergeFileEdits([editSet1, editSet2]);

      expect(result[0].textChanges).toHaveLength(2);
    });
  });

  describe("empty input", () => {
    it("returns empty array for empty array input", () => {
      expect(mergeFileEdits([])).toEqual([]);
    });

    it("returns empty array when all edit sets are empty", () => {
      expect(mergeFileEdits([[], []])).toEqual([]);
    });
  });
});
