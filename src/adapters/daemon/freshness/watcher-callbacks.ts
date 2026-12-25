import type { WatcherCallbacks } from "./watcher.js";

export function buildWatcherCallbacks(deps: {
  shouldSuppress: (filePath: string) => boolean;
  takeChange: (filePath: string) => boolean;
  recordStamp: (filePath: string) => void;
  invalidateFile: (filePath: string) => void;
  invalidateAll: () => void;
}): WatcherCallbacks {
  return {
    onFileChanged: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      if (!deps.takeChange(filePath)) return;
      deps.invalidateFile(filePath);
    },
    onFileAdded: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.recordStamp(filePath);
      deps.invalidateAll();
    },
    onFileRemoved: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      if (!deps.takeChange(filePath)) return;
      deps.invalidateAll();
    },
  };
}
