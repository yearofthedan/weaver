import * as nodeFs from "node:fs";
import * as path from "node:path";
import { afterEach, describe, expect, vi } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { daemonSelfWrites } from "../daemon-freshness/daemon-self-writes.js";
import type { WatcherHandle } from "../daemon-freshness/watcher.js";
import { startWatcher } from "../daemon-freshness/watcher.js";
import { buildWatcherCallbacks } from "../daemon-freshness/watcher-callbacks.js";
import { TS_EXTENSIONS } from "../utils/extensions.js";

const DEBOUNCE_MARGIN_MS = 500;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function watchWithSpies(dir: string) {
  const calls: string[] = [];
  const invalidateFile = vi.fn((filePath: string) => {
    calls.push(`${Date.now()} invalidateFile ${filePath}`);
  });
  const invalidateAll = vi.fn(() => {
    calls.push(`${Date.now()} invalidateAll`);
  });
  const handle = startWatcher(
    dir,
    TS_EXTENSIONS,
    buildWatcherCallbacks({
      shouldSuppress: daemonSelfWrites.shouldSuppress,
      takeChange: daemonSelfWrites.diskStamps.takeChange,
      recordStamp: daemonSelfWrites.diskStamps.record,
      invalidateFile,
      invalidateAll,
    }),
  );
  return { handle, invalidateFile, invalidateAll, calls };
}

describe("daemon self-write invalidation", () => {
  const handles: WatcherHandle[] = [];

  afterEach(async () => {
    for (const h of handles.splice(0)) await h.stop();
  });

  describe.each([
    ["a .ts file", "src/util.ts"],
    ["a .tsx file", "src/App.tsx"],
  ])("for %s", (_label, relativePath) => {
    test("suppresses invalidateFile for a change the daemon itself wrote", async ({ dir }) => {
      const file = path.join(dir, relativePath);
      nodeFs.mkdirSync(path.dirname(file), { recursive: true });
      nodeFs.writeFileSync(file, "original content\n");

      const { handle, invalidateFile } = watchWithSpies(dir);
      handles.push(handle);
      await handle.ready;

      daemonSelfWrites.fileSystem.writeFile(file, "written by the daemon\n");
      await wait(DEBOUNCE_MARGIN_MS);

      expect(invalidateFile).not.toHaveBeenCalled();
    });

    test("still invalidates a change made by something other than the daemon", async ({ dir }) => {
      const file = path.join(dir, relativePath);
      nodeFs.mkdirSync(path.dirname(file), { recursive: true });
      nodeFs.writeFileSync(file, "original content\n");

      const { handle, invalidateFile } = watchWithSpies(dir);
      handles.push(handle);
      await handle.ready;

      nodeFs.writeFileSync(file, "written by an editor\n");
      await wait(DEBOUNCE_MARGIN_MS);

      expect(invalidateFile).toHaveBeenCalledExactlyOnceWith(file);
    });

    test("suppresses invalidateAll for a file the daemon itself created", async ({ dir }) => {
      const file = path.join(dir, relativePath);
      nodeFs.mkdirSync(path.dirname(file), { recursive: true });

      const { handle, invalidateAll } = watchWithSpies(dir);
      handles.push(handle);
      await handle.ready;

      daemonSelfWrites.fileSystem.writeFile(file, "created by the daemon\n");
      await wait(DEBOUNCE_MARGIN_MS);

      expect(invalidateAll).not.toHaveBeenCalled();
    });

    test("still invalidates a file created by something other than the daemon", async ({ dir }) => {
      const file = path.join(dir, relativePath);
      nodeFs.mkdirSync(path.dirname(file), { recursive: true });

      const { handle, invalidateAll } = watchWithSpies(dir);
      handles.push(handle);
      await handle.ready;

      nodeFs.writeFileSync(file, "created by an editor\n");
      await wait(DEBOUNCE_MARGIN_MS);

      expect(invalidateAll).toHaveBeenCalledOnce();
    });

    test("suppresses invalidateAll for a file the daemon itself deleted", async ({ dir }) => {
      const file = path.join(dir, relativePath);
      nodeFs.mkdirSync(path.dirname(file), { recursive: true });
      nodeFs.writeFileSync(file, "about to be removed by the daemon\n");

      const { handle, invalidateAll } = watchWithSpies(dir);
      handles.push(handle);
      await handle.ready;

      daemonSelfWrites.fileSystem.unlink(file);
      await wait(DEBOUNCE_MARGIN_MS);

      expect(invalidateAll).not.toHaveBeenCalled();
    });

    test("still invalidates a file deleted by something other than the daemon", async ({ dir }) => {
      const file = path.join(dir, relativePath);
      nodeFs.mkdirSync(path.dirname(file), { recursive: true });
      nodeFs.writeFileSync(file, "about to be removed by an editor\n");

      const { handle, invalidateAll, calls } = watchWithSpies(dir);
      handles.push(handle);
      await handle.ready;

      nodeFs.unlinkSync(file);
      await wait(DEBOUNCE_MARGIN_MS);

      expect(invalidateAll, JSON.stringify(calls)).toHaveBeenCalledOnce();
    });
  });

  test("an external write landing on top of the daemon's own write is not suppressed", async ({
    dir,
  }) => {
    const file = path.join(dir, "src/racing.ts");
    nodeFs.mkdirSync(path.dirname(file), { recursive: true });
    nodeFs.writeFileSync(file, "original content\n");

    const { handle, invalidateFile } = watchWithSpies(dir);
    handles.push(handle);
    await handle.ready;

    daemonSelfWrites.fileSystem.writeFile(file, "written by the daemon\n");
    await wait(20);
    nodeFs.writeFileSync(file, "then overwritten by an editor\n");
    await wait(DEBOUNCE_MARGIN_MS);

    expect(invalidateFile).toHaveBeenCalledExactlyOnceWith(file);
  });
});
