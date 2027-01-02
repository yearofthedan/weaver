export interface ExitWatchOpts {
  now: () => number;
  isBusy: () => boolean;
  isWorkspaceGone: () => boolean;
  isLockfileOurs: () => boolean;
  exit: () => void;
  retire: () => void;
  timeoutMs?: number;
  intervalMs?: number;
}

export interface ExitWatch {
  markActive: () => void;
  stop: () => void;
}

const DEFAULT_TIMEOUT_MS = 30 * 60 * 1000;
const DEFAULT_INTERVAL_MS = 60 * 1000;

export function startExitWatch(opts: ExitWatchOpts): ExitWatch {
  let lastConnection = opts.now();

  const isIdle = () =>
    !opts.isBusy() && opts.now() - lastConnection >= (opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  const handle = setInterval(() => {
    if (!opts.isLockfileOurs()) {
      opts.retire();
      return;
    }
    if (isIdle() || opts.isWorkspaceGone()) opts.exit();
  }, opts.intervalMs ?? DEFAULT_INTERVAL_MS);

  handle.unref();

  return {
    markActive: () => {
      lastConnection = opts.now();
    },
    stop: () => {
      clearInterval(handle);
    },
  };
}
