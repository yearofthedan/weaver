export interface IdleTimerOpts {
  now: () => number;
  evict: () => void;
  timeoutMs?: number;
  intervalMs?: number;
}

export interface IdleTimer {
  reset: () => void;
  stop: () => void;
}

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;
const DEFAULT_INTERVAL_MS = 60 * 1000;

export function startIdleTimer(opts: IdleTimerOpts): IdleTimer {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const intervalMs = opts.intervalMs ?? DEFAULT_INTERVAL_MS;

  let lastActivity = opts.now();
  let evicted = false;

  const handle = setInterval(() => {
    if (!evicted && opts.now() - lastActivity >= timeoutMs) {
      evicted = true;
      opts.evict();
    }
  }, intervalMs);

  handle.unref();

  return {
    reset: () => {
      lastActivity = opts.now();
      evicted = false;
    },
    stop: () => {
      clearInterval(handle);
    },
  };
}
