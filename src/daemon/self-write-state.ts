import type { FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { evictDiagnosticParse } from "./engine-provider.js";
import { RecordingFileSystem } from "./recording-filesystem.js";
import { createSelfWriteLedger } from "./self-write-ledger.js";

export interface SelfWriteState {
  fileSystem: FileSystem;
  shouldSuppress(path: string): boolean;
  drainPending(): string[];
}

export function createSelfWriteState(
  inner: FileSystem,
  onMutated: (path: string) => void = () => {},
): SelfWriteState {
  const ledger = createSelfWriteLedger(inner);
  const pending = new Set<string>();
  return {
    fileSystem: new RecordingFileSystem(inner, ledger, (path) => {
      pending.add(path);
      onMutated(path);
    }),
    shouldSuppress: (path) => ledger.shouldSuppress(path),
    drainPending: () => {
      const paths = [...pending];
      pending.clear();
      return paths;
    },
  };
}

const daemonState = createSelfWriteState(new NodeFileSystem(), evictDiagnosticParse);

export function getSharedFileSystem(): FileSystem {
  return daemonState.fileSystem;
}

export function shouldSuppressSelfWrite(path: string): boolean {
  return daemonState.shouldSuppress(path);
}

export function drainPendingMutations(): string[] {
  return daemonState.drainPending();
}
