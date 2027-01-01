import * as path from 'node:path';
import { watch } from 'chokidar';
import { isInSkippedDir } from '../../../utils/file-walk.js';

export interface WatcherCallbacks {
  onFileChanged: (filePath: string) => void;
  onFileAdded: (filePath: string) => void;
  onFileRemoved: (filePath: string) => void;
}

export interface WatcherHandle {
  ready: Promise<void>;
  stop: () => Promise<void>;
}

const DEBOUNCE_MS = 200;

export function startWatcher(
  workspaceRoot: string,
  extensions: ReadonlySet<string>,
  callbacks: WatcherCallbacks,
): WatcherHandle {
  const pending = new Map<string, { type: 'change' | 'add' | 'unlink'; timer: NodeJS.Timeout }>();

  function schedule(filePath: string, type: 'change' | 'add' | 'unlink'): void {
    const existing = pending.get(filePath);
    if (existing) clearTimeout(existing.timer);

    const timer = setTimeout(() => {
      pending.delete(filePath);
      if (type === 'change') callbacks.onFileChanged(filePath);
      else if (type === 'add') callbacks.onFileAdded(filePath);
      else callbacks.onFileRemoved(filePath);
    }, DEBOUNCE_MS);

    pending.set(filePath, { type, timer });
  }

  const watcher = watch(workspaceRoot, {
    ignored: (filePath: string) => isInSkippedDir(filePath),
    ignoreInitial: true,
    persistent: false,
  });

  const isWatched = (filePath: string) => extensions.has(path.extname(filePath));

  watcher.on('change', (filePath: string) => {
    if (isWatched(filePath)) schedule(filePath, 'change');
  });

  watcher.on('add', (filePath: string) => {
    if (isWatched(filePath)) schedule(filePath, 'add');
  });

  watcher.on('unlink', (filePath: string) => {
    if (isWatched(filePath)) schedule(filePath, 'unlink');
  });

  // simplified: executor form, since lib ES2022 has no Promise.withResolvers; upgrade when tsconfig.json lib reaches ES2024.
  const ready = new Promise<void>((resolve) => {
    watcher.once('ready', resolve);
  });

  return {
    ready,
    stop: async () => {
      for (const { timer } of pending.values()) clearTimeout(timer);
      pending.clear();
      await watcher.close();
    },
  };
}
