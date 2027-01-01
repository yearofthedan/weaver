import { existsSync, readFileSync, rmSync } from "node:fs";
import { describe, expect } from "vite-plus/test";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import {
  callDaemonSocket,
  killDaemon,
  runCliCommand,
} from "../../__testHelpers__/process-helpers.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { daemonFiles } from "../daemon/lifecycle/paths.js";
import { removeDaemonFiles } from "../daemon/lifecycle/remove-daemon-files.js";

const nodeFs = new NodeFileSystem();

describe("--verbose on an operation that spawns the daemon", () => {
  test.afterEach(({ dir }) => {
    killDaemon(dir);
    removeDaemonFiles(dir, nodeFs);
    rmSync(daemonFiles(dir).logfile, { force: true });
  });

  test("with --verbose, spawns a daemon that logs the request", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);

    const { exitCode } = await runCliCommand(
      [
        "find-references",
        "--workspace",
        dir,
        "--verbose",
        '{"file":"src/utils.ts","line":1,"col":17}',
      ],
      30_000,
    );
    expect(exitCode).toBe(0);

    await callDaemonSocket(dir, { method: "ping", params: {} });

    expect(JSON.parse(readFileSync(daemonFiles(dir).logfile, "utf8"))).toMatchObject({
      method: "findReferences",
      status: "success",
    });
  }, 60_000);

  test("without --verbose, spawns a daemon that writes no log", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);

    const { exitCode } = await runCliCommand(
      ["find-references", "--workspace", dir, '{"file":"src/utils.ts","line":1,"col":17}'],
      30_000,
    );

    expect(exitCode).toBe(0);
    expect(existsSync(daemonFiles(dir).logfile)).toBe(false);
  }, 60_000);
});
