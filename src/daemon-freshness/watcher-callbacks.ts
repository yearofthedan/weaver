import type { WatcherCallbacks } from "./watcher.js";

export function buildWatcherCallbacks(deps: {
  shouldSuppress: (filePath: string) => boolean;
  invalidateFile: (filePath: string) => void;
  invalidateAll: () => void;
}): WatcherCallbacks {
  return {
    onFileChanged: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.invalidateFile(filePath);
    },
    onFileAdded: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.invalidateAll();
    },
    onFileRemoved: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.invalidateAll();
    },
  };
}
