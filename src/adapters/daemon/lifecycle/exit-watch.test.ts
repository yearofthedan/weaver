import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { startExitWatch } from './exit-watch.js';

const MINUTE = 60_000;

describe('startExitWatch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function harness(overrides: Partial<Parameters<typeof startExitWatch>[0]> = {}) {
    const exit = vi.fn();
    const retire = vi.fn();
    const watch = startExitWatch({
      now: Date.now,
      isBusy: () => false,
      isWorkspaceGone: () => false,
      isLockfileOurs: () => true,
      exit,
      retire,
      ...overrides,
    });
    return { exit, retire, watch };
  }

  it('exits after 30 minutes without a connection, and not before', () => {
    const { exit } = harness();

    vi.advanceTimersByTime(29 * MINUTE + 59_999);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledOnce();
  });

  it('starts the 30 minutes again on a connection', () => {
    const { exit, watch } = harness();

    vi.advanceTimersByTime(20 * MINUTE);
    watch.markActive();

    vi.advanceTimersByTime(29 * MINUTE);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1 * MINUTE);
    expect(exit).toHaveBeenCalledOnce();
  });

  it('does not exit for idleness while a request is queued or running', () => {
    let busy = true;
    const { exit } = harness({ isBusy: () => busy });

    vi.advanceTimersByTime(45 * MINUTE);
    expect(exit).not.toHaveBeenCalled();

    busy = false;
    vi.advanceTimersByTime(1 * MINUTE);
    expect(exit).toHaveBeenCalledOnce();
  });

  it('exits at the first 60 s check after the workspace goes, however recent the last connection', () => {
    let gone = false;
    const { exit, watch } = harness({ isWorkspaceGone: () => gone });

    vi.advanceTimersByTime(1 * MINUTE);
    expect(exit).not.toHaveBeenCalled();

    gone = true;
    watch.markActive();
    vi.advanceTimersByTime(59_999);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledOnce();
  });

  it('retires, instead of exiting, at the next check once the lockfile no longer names it', () => {
    let ours = true;
    const { exit, retire } = harness({ isLockfileOurs: () => ours, isBusy: () => true });

    vi.advanceTimersByTime(1 * MINUTE);
    expect(retire).not.toHaveBeenCalled();

    ours = false;
    vi.advanceTimersByTime(59_999);
    expect(retire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(retire).toHaveBeenCalledOnce();
    expect(exit).not.toHaveBeenCalled();
  });

  it('never retires once stopped', () => {
    const { retire, watch } = harness({ isLockfileOurs: () => false });

    watch.stop();
    vi.advanceTimersByTime(60 * MINUTE);

    expect(retire).not.toHaveBeenCalled();
  });

  it('never exits once stopped', () => {
    const { exit, watch } = harness({ isWorkspaceGone: () => true });

    watch.stop();
    vi.advanceTimersByTime(60 * MINUTE);

    expect(exit).not.toHaveBeenCalled();
  });

  it('does not keep the process alive', () => {
    vi.useRealTimers();
    const timeouts = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
    const before = timeouts();

    const { watch } = harness();
    const after = timeouts();
    watch.stop();

    expect(after).toBe(before);
  });
});
