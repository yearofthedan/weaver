import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { afterEach, describe, expect, vi } from "vitest";
import { FIXTURES, type FixtureName, fixtureTest as test } from "../__testHelpers__/helpers.js";
import {
  callDaemonSocket,
  killDaemon,
  spawnAndWaitForReady,
} from "../__testHelpers__/process-helpers.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { isDaemonAlive } from "./is-daemon-alive.js";
import { daemonFiles } from "./paths.js";
import { removeDaemonFiles } from "./remove-daemon-files.js";

const nodeFs = new NodeFileSystem();

function sendRawToSocket(dir: string, raw: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(daemonFiles(dir).socket);
    let buf = "";
    socket.on("connect", () => {
      socket.write(`${raw}\n`);
    });
    socket.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      const nl = buf.indexOf("\n");
      if (nl !== -1) {
        try {
          resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>);
        } catch (e) {
          reject(e);
        }
        socket.destroy();
      }
    });
    socket.on("error", reject);
  });
}

const WORKSPACE_FIXTURE = FIXTURES.simpleTs.name;

describe("daemon command", () => {
  const dirs: string[] = [];
  const procs: import("node:child_process").ChildProcess[] = [];

  afterEach(() => {
    vi.unstubAllEnvs();
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    for (const dir of dirs.splice(0)) {
      killDaemon(dir);
      removeDaemonFiles(dir, nodeFs);
      fs.rmSync(daemonFiles(dir).logfile, { force: true });
    }
  });

  async function setup(seedNamedFixture: (name: FixtureName) => Promise<string>) {
    const dir = await seedNamedFixture(WORKSPACE_FIXTURE);
    dirs.push(dir);
    return dir;
  }

  test("writes a socket file after becoming ready", async ({ seedNamedFixture }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(true);
  });

  test("writes a lockfile containing a live PID and a startedAt timestamp", async ({
    seedNamedFixture,
  }) => {
    const dir = await setup(seedNamedFixture);
    const before = Date.now();
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);
    const after = Date.now();

    const raw = fs.readFileSync(daemonFiles(dir).lockfile, "utf8");
    const lock = JSON.parse(raw) as { pid: number; startedAt: number };
    expect(Number.isNaN(lock.pid)).toBe(false);
    expect(() => process.kill(lock.pid, 0)).not.toThrow();
    expect(lock.startedAt).toBeGreaterThanOrEqual(before);
    expect(lock.startedAt).toBeLessThanOrEqual(after);
  });

  test("creates the cache directory readable only by its owner", async ({ seedInlineFixture }) => {
    const root = await seedInlineFixture({ "home/.keep": "", "workspace/a.ts": "" });
    vi.stubEnv("HOME", path.join(root, "home"));
    const proc = await spawnAndWaitForReady([
      "daemon",
      "--workspace",
      path.join(root, "workspace"),
    ]);
    const exited = new Promise((resolve) => proc.once("exit", resolve));

    const { mode } = fs.statSync(path.join(root, "home", ".cache", "weaver"));
    proc.kill();
    await exited;

    expect(mode & 0o777).toBe(0o700);
  });

  test("logs each request with --verbose", async ({ seedNamedFixture }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir, "--verbose"]);
    procs.push(proc);

    await callDaemonSocket(dir, { method: "getTypeErrors", params: {} });

    expect(JSON.parse(fs.readFileSync(daemonFiles(dir).logfile, "utf8"))).toMatchObject({
      method: "getTypeErrors",
      status: "success",
    });
  });

  test("writes no log without --verbose, whatever WEAVER_VERBOSE says", async ({
    seedNamedFixture,
  }) => {
    vi.stubEnv("WEAVER_VERBOSE", "1");
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    await callDaemonSocket(dir, { method: "getTypeErrors", params: {} });

    expect(fs.existsSync(daemonFiles(dir).logfile)).toBe(false);
  });

  test("isDaemonAlive returns false when socket file is missing even if lockfile exists", async ({
    seedNamedFixture,
  }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    fs.unlinkSync(daemonFiles(dir).socket);

    expect(isDaemonAlive(dir, nodeFs)).toBe(false);
  });

  test("picks up a new source file added out-of-band via the watcher", async ({
    seedNamedFixture,
  }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const newFile = path.join(dir, "src", "consumer.ts");
    fs.writeFileSync(
      newFile,
      'import { greetUser } from "./utils";\nexport const msg = greetUser("test");\n',
    );

    await new Promise((resolve) => setTimeout(resolve, 600));

    const utilsPath = path.join(dir, "src", "utils.ts");
    const response = await callDaemonSocket(dir, {
      method: "findReferences",
      params: { file: utilsPath, line: 1, col: 17 },
    });

    expect(response.status).toBe("success");
    const refs = (response as { references: Array<{ file: string }> }).references;
    expect(refs.some((r) => r.file === newFile)).toBe(true);
  });

  test("killDaemon terminates the inner node process", async ({ seedNamedFixture }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const raw = fs.readFileSync(daemonFiles(dir).lockfile, "utf8");
    const { pid } = JSON.parse(raw) as { pid: number; startedAt: number };
    expect(() => process.kill(pid, 0)).not.toThrow();

    killDaemon(dir);

    await new Promise((r) => setTimeout(r, 300));

    expect(() => process.kill(pid, 0)).toThrow();
  });

  test("removes socket and lockfile on SIGTERM", async ({ seedNamedFixture }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const raw = fs.readFileSync(daemonFiles(dir).lockfile, "utf8");
    const { pid } = JSON.parse(raw) as { pid: number };
    process.kill(pid, "SIGTERM");

    const deadline = Date.now() + 5_000;
    while (fs.existsSync(daemonFiles(dir).socket) || fs.existsSync(daemonFiles(dir).lockfile)) {
      if (Date.now() >= deadline) break;
      await new Promise((r) => setTimeout(r, 50));
    }

    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(false);
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(false);
  });

  describe("PARSE_ERROR for valid JSON that fails envelope validation", () => {
    test.for([
      ["empty method string", { method: "", params: {} }],
      ["params is not an object", { method: "rename", params: "not-an-object" }],
    ] as const)("%s returns PARSE_ERROR", async ([, req], { seedNamedFixture }) => {
      const dir = await setup(seedNamedFixture);
      const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
      procs.push(proc);

      const response = await callDaemonSocket(
        dir,
        req as { method: string; params: Record<string, unknown> },
      );
      expect(response).toMatchObject({ status: "error", error: "PARSE_ERROR" });
    });
  });

  test("returns PARSE_ERROR for invalid JSON (SyntaxError)", async ({ seedNamedFixture }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const response = await sendRawToSocket(dir, "not valid json {{{");
    expect(response).toMatchObject({ status: "error", error: "PARSE_ERROR" });
    expect(typeof response.message).toBe("string");
    expect((response.message as string).length).toBeGreaterThan(0);
  });

  test("returns FILE_NOT_FOUND over the socket for getTypeErrors on a missing file", async ({
    seedNamedFixture,
  }) => {
    const dir = await setup(seedNamedFixture);
    const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(proc);

    const response = await callDaemonSocket(dir, {
      method: "getTypeErrors",
      params: { file: path.join(dir, "does-not-exist.ts") },
    });

    expect(response).toMatchObject({ status: "error", error: "FILE_NOT_FOUND" });
  });

  describe("project structure changing mid-session", () => {
    test("a tsconfig added after the first request governs the next request's diagnostics", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "src/greet.ts": "export function greet(name) {\n  return 'hi ' + name;\n}\n",
      });
      dirs.push(dir);
      const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
      procs.push(proc);

      const file = path.join(dir, "src", "greet.ts");

      const before = await callDaemonSocket(dir, { method: "getTypeErrors", params: { file } });
      expect(before.status).toBe("success");
      expect((before.diagnostics as Array<{ code: number }>).map((d) => d.code)).toContain(7006);

      fs.writeFileSync(
        path.join(dir, "tsconfig.json"),
        JSON.stringify({ compilerOptions: { strict: false }, include: ["src/**/*.ts"] }),
      );

      const after = await callDaemonSocket(dir, { method: "getTypeErrors", params: { file } });
      expect(after.status).toBe("success");
      expect((after.diagnostics as Array<{ code: number }>).map((d) => d.code)).not.toContain(7006);
    });

    test("a tsconfig deleted after the first request does not fail the next request", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": JSON.stringify({ compilerOptions: { strict: false } }),
        "src/greet.ts": "export function greet(name) {\n  return 'hi ' + name;\n}\n",
      });
      dirs.push(dir);
      const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
      procs.push(proc);

      const file = path.join(dir, "src", "greet.ts");

      const before = await callDaemonSocket(dir, { method: "getTypeErrors", params: { file } });
      expect(before.status).toBe("success");
      expect((before.diagnostics as Array<{ code: number }>).map((d) => d.code)).not.toContain(
        7006,
      );

      fs.unlinkSync(path.join(dir, "tsconfig.json"));

      const after = await callDaemonSocket(dir, { method: "getTypeErrors", params: { file } });
      expect(after.status).toBe("success");
      expect(after.error).toBeUndefined();
      expect((after.diagnostics as Array<{ code: number }>).map((d) => d.code)).toContain(7006);
    });

    test("a tsconfig added nearer a file than the previously resolved one takes over", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": JSON.stringify({
          compilerOptions: { strict: false },
          include: ["packages/**/*.ts"],
        }),
        "packages/app/src/greet.ts": "export function greet(name) {\n  return 'hi ' + name;\n}\n",
      });
      dirs.push(dir);
      const proc = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
      procs.push(proc);

      const file = path.join(dir, "packages", "app", "src", "greet.ts");

      const before = await callDaemonSocket(dir, { method: "getTypeErrors", params: { file } });
      expect(before.status).toBe("success");
      expect((before.diagnostics as Array<{ code: number }>).map((d) => d.code)).not.toContain(
        7006,
      );

      fs.writeFileSync(
        path.join(dir, "packages", "app", "tsconfig.json"),
        JSON.stringify({ compilerOptions: { strict: true }, include: ["src/**/*.ts"] }),
      );

      const after = await callDaemonSocket(dir, { method: "getTypeErrors", params: { file } });
      expect(after.status).toBe("success");
      expect((after.diagnostics as Array<{ code: number }>).map((d) => d.code)).toContain(7006);
    });
  });
});
