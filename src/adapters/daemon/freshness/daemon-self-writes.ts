import { NodeFileSystem } from "../../../ports/node-filesystem.js";
import { createDiskStamps } from "./disk-stamps.js";
import { engineProvider } from "./engine-provider.js";
import { createSelfWriteState } from "./self-write-state.js";
import { isWatchedPath } from "./watched-path.js";

const fileSystem = new NodeFileSystem();
const diskStamps = createDiskStamps(fileSystem, isWatchedPath);
const state = createSelfWriteState(fileSystem, (path) => {
  engineProvider.evictDiagnosticParse(path);
  diskStamps.record(path);
});

export const daemonSelfWrites = {
  fileSystem: state.fileSystem,
  shouldSuppress: state.shouldSuppress,
  drainPending: state.drainPending,
  diskStamps,
};
