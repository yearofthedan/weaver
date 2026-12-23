export interface ExitWatchOpts {
  now: () => number;
  isBusy: () => boolean;
  isWorkspaceGone: () => boolean;
  exit: () => void;
  idleTimeoutMs?: number;
  checkIntervalMs?: number;
}

export interface ExitWatch {
  connectionOpened: () => void;
  stop: () => void;
}

const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const DEFAULT_CHECK_INTERVAL_MS = 60 * 1000;

export function startExitWatch(opts: ExitWatchOpts): ExitWatch {
  const idleTimeoutMs = opts.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  const checkIntervalMs = opts.checkIntervalMs ?? DEFAULT_CHECK_INTERVAL_MS;

  let lastConnection = opts.now();

  const isIdle = () => !opts.isBusy() && opts.now() - lastConnection >= idleTimeoutMs;

  const handle = setInterval(() => {
    if (isIdle() || opts.isWorkspaceGone()) opts.exit();
  }, checkIntervalMs);

  handle.unref();

  return {
    connectionOpened: () => {
      lastConnection = opts.now();
    },
    stop: () => {
      clearInterval(handle);
    },
  };
}
