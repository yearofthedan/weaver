export interface ExitWatchOpts {
  now: () => number;
  isBusy: () => boolean;
  isWorkspaceGone: () => boolean;
  isLockfileOurs: () => boolean;
  exit: () => void;
  retire: () => void;
}

export interface ExitWatch {
  markActive: () => void;
  stop: () => void;
}

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 1000;

export function startExitWatch(opts: ExitWatchOpts): ExitWatch {
  let lastConnection = opts.now();

  const isIdle = () => !opts.isBusy() && opts.now() - lastConnection >= IDLE_TIMEOUT_MS;

  const handle = setInterval(() => {
    if (!opts.isLockfileOurs()) {
      opts.retire();
      return;
    }
    if (isIdle() || opts.isWorkspaceGone()) opts.exit();
  }, CHECK_INTERVAL_MS);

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
