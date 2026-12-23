import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startExitWatch } from "./exit-watch.js";

const MINUTE = 60_000;

describe("startExitWatch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function harness(overrides: Partial<Parameters<typeof startExitWatch>[0]> = {}) {
    const exit = vi.fn();
    const watch = startExitWatch({
      now: Date.now,
      isBusy: () => false,
      isWorkspaceGone: () => false,
      exit,
      ...overrides,
    });
    return { exit, watch };
  }

  it("exits after 30 minutes without a connection, and not before", () => {
    const { exit } = harness();

    vi.advanceTimersByTime(29 * MINUTE + 59_999);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledOnce();
  });

  it("starts the 30 minutes again on a connection", () => {
    const { exit, watch } = harness();

    vi.advanceTimersByTime(20 * MINUTE);
    watch.connectionOpened();

    vi.advanceTimersByTime(29 * MINUTE);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1 * MINUTE);
    expect(exit).toHaveBeenCalledOnce();
  });

  it("does not exit for idleness while a request is queued or running", () => {
    let busy = true;
    const { exit } = harness({ isBusy: () => busy });

    vi.advanceTimersByTime(45 * MINUTE);
    expect(exit).not.toHaveBeenCalled();

    busy = false;
    vi.advanceTimersByTime(1 * MINUTE);
    expect(exit).toHaveBeenCalledOnce();
  });

  it("exits at the first 60 s check after the workspace goes, however recent the last connection", () => {
    let gone = false;
    const { exit, watch } = harness({ isWorkspaceGone: () => gone });

    vi.advanceTimersByTime(1 * MINUTE);
    expect(exit).not.toHaveBeenCalled();

    gone = true;
    watch.connectionOpened();
    vi.advanceTimersByTime(59_999);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledOnce();
  });

  it("takes a shorter idle timeout and check interval", () => {
    const { exit } = harness({ idleTimeoutMs: 100, checkIntervalMs: 10 });

    vi.advanceTimersByTime(99);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledOnce();
  });

  it("never exits once stopped", () => {
    const { exit, watch } = harness({ isWorkspaceGone: () => true });

    watch.stop();
    vi.advanceTimersByTime(60 * MINUTE);

    expect(exit).not.toHaveBeenCalled();
  });
});
