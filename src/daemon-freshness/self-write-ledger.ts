import { createHash } from "node:crypto";
import type { FileSystem } from "../ports/filesystem.js";

export interface SelfWriteLedger {
  recordWrite(path: string): void;
  recordRemoval(path: string): void;
  shouldSuppress(path: string): boolean;
}

type LedgerEntry = { kind: "write"; digest: string } | { kind: "removal" };

const MAX_ENTRIES = 1000;

const DIRECTORY_DIGEST = "directory";

function digestOf(fs: FileSystem, path: string): string | undefined {
  try {
    if (fs.stat(path).isDirectory()) return DIRECTORY_DIGEST;
    return createHash("sha1").update(fs.readFile(path)).digest("hex");
  } catch {
    return undefined;
  }
}

function diskMatches(fs: FileSystem, path: string, entry: LedgerEntry): boolean {
  if (entry.kind === "removal") return !fs.exists(path);
  return digestOf(fs, path) === entry.digest;
}

export function createSelfWriteLedger(fs: FileSystem): SelfWriteLedger {
  const entries = new Map<string, LedgerEntry>();
  function record(path: string, entry: LedgerEntry): void {
    entries.delete(path);
    entries.set(path, entry);
    if (entries.size > MAX_ENTRIES) {
      const oldest = entries.keys().next().value;
      if (oldest !== undefined) entries.delete(oldest);
    }
  }

  return {
    recordWrite(path: string): void {
      const digest = digestOf(fs, path);
      if (digest !== undefined) record(path, { kind: "write", digest });
    },

    recordRemoval(path: string): void {
      record(path, { kind: "removal" });
    },

    shouldSuppress(path: string): boolean {
      const entry = entries.get(path);
      if (!entry || !diskMatches(fs, path, entry)) return false;
      entries.delete(path);
      return true;
    },
  };
}
