import * as fs from "node:fs";
import { afterEach, describe, expect } from "vite-plus/test";
import {
  FIXTURES,
  type FixtureName,
  fixtureTest as test,
} from "../../../__testHelpers__/helpers.js";
import {
  killDaemon,
  runCliCommand,
  spawnAndWaitForReady,
} from "../../../__testHelpers__/process-helpers.js";
import { NodeFileSystem } from "../../../ports/node-filesystem.js";
import { daemonFiles } from "./paths.js";
import { removeDaemonFiles } from "./remove-daemon-files.js";

const nodeFs = new NodeFileSystem();

const WORKSPACE_FIXTURE = FIXTURES.simpleTs.name;

describe("stop command", () => {
  const dirs: string[] = [];
  const procs: import("node:child_process").ChildProcess[] = [];

  afterEach(() => {
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    for (const dir of dirs.splice(0)) {
      killDaemon(dir);
      removeDaemonFiles(dir, nodeFs);
    }
  });

  async function setup(seedNamedFixture: (name: FixtureName) => Promise<string>) {
    const dir = await seedNamedFixture(WORKSPACE_FIXTURE);
    dirs.push(dir);
    return dir;
  }

  test("stops a running daemon, exits 0, and removes socket + lockfile", async ({
    seedNamedFixture,
  }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const result = await runCliCommand(["stop", "--workspace", dir], 20_000);

    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout.trim())).toMatchObject({ status: "success", stopped: true });
    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(false);
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(false);
  });

  test("exits 0 with stopped:false when no daemon is running", async ({ seedNamedFixture }) => {
    const dir = await setup(seedNamedFixture);

    const result = await runCliCommand(["stop", "--workspace", dir]);

    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout.trim())).toMatchObject({ status: "success", stopped: false });
  });
});
