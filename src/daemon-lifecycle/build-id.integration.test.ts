import { type ChildProcess, spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect } from "vitest";
import { FIXTURES, fixtureTest as test } from "../__testHelpers__/helpers.js";
import {
  BUILT_CLI_ENTRY,
  callDaemonSocket,
  killDaemon,
  runBuiltCliCommand,
  runCliCommand,
  spawnAndWaitForReady,
} from "../__testHelpers__/process-helpers.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { readBuildId } from "./build-id.js";
import { isDaemonAlive } from "./is-daemon-alive.js";
import { daemonFiles } from "./paths.js";
import { removeDaemonFiles } from "./remove-daemon-files.js";

const nodeFs = new NodeFileSystem();

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");
const TSX_BIN = path.join(PROJECT_ROOT, "node_modules", ".bin", "tsx");
const FAKE_DAEMON = path.join(PROJECT_ROOT, "src", "__testHelpers__", "fake-daemon.ts");

function daemonPid(dir: string): number {
  return (JSON.parse(fs.readFileSync(daemonFiles(dir).lockfile, "utf8")) as { pid: number }).pid;
}

function spawnFakeDaemon(workspaceDir: string, buildId: number): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      TSX_BIN,
      [FAKE_DAEMON, "--workspace", workspaceDir, "--build-id", String(buildId)],
      { stdio: ["ignore", "ignore", "pipe"] },
    );

    let buf = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Timed out waiting for fake daemon ready signal"));
    }, 15_000);

    // biome-ignore lint/style/noNonNullAssertion: stderr is always available since stdio[2] is "pipe"
    child.stderr!.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      for (const line of buf.split("\n")) {
        try {
          const msg = JSON.parse(line.trim());
          if (msg.status === "ready") {
            clearTimeout(timer);
            resolve(child);
          }
        } catch {}
      }
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Fake daemon exited early with code ${code}`));
    });
  });
}

describe("daemon build identity", () => {
  const dirs: string[] = [];
  const procs: ChildProcess[] = [];

  afterEach(() => {
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    for (const dir of dirs.splice(0)) {
      killDaemon(dir);
      removeDaemonFiles(dir, nodeFs);
    }
  });

  test("ping reports the build the daemon is running", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const response = await callDaemonSocket(dir, { method: "ping", params: {} });

    expect(response).toMatchObject({ status: "success", buildId: readBuildId() });
    expect(typeof response.buildId).toBe("number");
  });

  test("kills and respawns a daemon reporting a different build", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);

    const fakeDaemon = await spawnFakeDaemon(dir, -1);
    procs.push(fakeDaemon);
    const fakePid = daemonPid(dir);

    const { exitCode } = await runCliCommand(
      ["find-references", "--workspace", dir, '{"file":"src/utils.ts","line":1,"col":17}'],
      30_000,
    );
    expect(exitCode).toBe(0);

    expect(daemonPid(dir)).not.toBe(fakePid);
    expect(isDaemonAlive(dir, nodeFs)).toBe(true);
  }, 60_000);

  test("respawns the daemon after the built CLI is rebuilt", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);

    const before = await runBuiltCliCommand([
      "find-references",
      "--workspace",
      dir,
      '{"file":"src/utils.ts","line":1,"col":17}',
    ]);
    expect(before.exitCode).toBe(0);
    const firstPid = daemonPid(dir);

    const original = fs.statSync(BUILT_CLI_ENTRY);
    try {
      const rebuiltAt = new Date(original.mtimeMs + 5_000);
      fs.utimesSync(BUILT_CLI_ENTRY, rebuiltAt, rebuiltAt);

      const after = await runBuiltCliCommand([
        "find-references",
        "--workspace",
        dir,
        '{"file":"src/utils.ts","line":1,"col":17}',
      ]);
      expect(after.exitCode).toBe(0);

      expect(daemonPid(dir)).not.toBe(firstPid);
      expect(isDaemonAlive(dir, nodeFs)).toBe(true);
    } finally {
      fs.utimesSync(BUILT_CLI_ENTRY, original.atime, original.mtime);
    }
  }, 90_000);

  test("reuses the daemon when the build has not changed", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);

    const first = await runBuiltCliCommand([
      "find-references",
      "--workspace",
      dir,
      '{"file":"src/utils.ts","line":1,"col":17}',
    ]);
    expect(first.exitCode).toBe(0);
    const firstPid = daemonPid(dir);

    const second = await runBuiltCliCommand([
      "find-references",
      "--workspace",
      dir,
      '{"file":"src/utils.ts","line":1,"col":17}',
    ]);
    expect(second.exitCode).toBe(0);

    expect(daemonPid(dir)).toBe(firstPid);
  }, 90_000);
});
