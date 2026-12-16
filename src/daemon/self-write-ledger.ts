import { createHash } from "node:crypto";
import type { FileSystem } from "../ports/filesystem.js";

export interface SelfWriteLedger {
  recordWrite(path: string): void;
  recordRemoval(path: string): void;
  /** True when this event is the daemon's own write and should not invalidate. */
  shouldSuppress(path: string): boolean;
}

type LedgerEntry = { kind: "write"; digest: string } | { kind: "removal" };

/**
 * Upper bound on tracked paths, well above the largest realistic single
 * operation (~22 files measured on a real app; a directory move ten times
 * that size is still a few hundred). Eviction only engages on a
 * pathological run, never ordinary use.
 */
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

/**
 * Tracks paths the daemon itself just wrote or removed, so the watcher can
 * tell its own writes apart from a genuine external edit and skip
 * invalidating compilers that are already correct.
 */
export function createSelfWriteLedger(fs: FileSystem): SelfWriteLedger {
  const entries = new Map<string, LedgerEntry>();
  function record(path: string, entry: LedgerEntry): void {
    entries.delete(path); // re-insert at the end so eviction order tracks recency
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
      if (!entry) return false;

      if (entry.kind === "removal") {
        if (fs.exists(path)) return false;
        entries.delete(path);
        return true;
      }

      if (digestOf(fs, path) !== entry.digest) return false;
      entries.delete(path);
      return true;
    },
  };
}
