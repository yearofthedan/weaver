import type { ChildProcess } from "node:child_process";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { FIXTURES, readFile, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import {
  killDaemon,
  runCliCommand,
  spawnAndWaitForReady,
} from "../../__testHelpers__/process-helpers.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { removeDaemonFiles } from "../daemon/lifecycle/remove-daemon-files.js";

const nodeFs = new NodeFileSystem();

describe("CLI transport — workspace security", () => {
  const procs: ChildProcess[] = [];
  test.afterEach(({ dir }) => {
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    killDaemon(dir);
    removeDaemonFiles(dir, nodeFs);
  });

  test("rename rejects a file path outside the workspace", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const params = JSON.stringify({
      file: path.join(os.tmpdir(), "outside.ts"),
      line: 1,
      col: 1,
      newName: "hacked",
    });

    const { exitCode, stdout } = await runCliCommand(
      ["rename", "--workspace", dir, params],
      15_000,
    );

    const response = JSON.parse(stdout.trim()) as Record<string, unknown>;
    expect(response.status).toBe("error");
    expect(response.error).toBe("WORKSPACE_VIOLATION");
    expect(exitCode).toBe(1);
  }, 60_000);

  test("move-file rejects oldPath outside the workspace", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const params = JSON.stringify({
      oldPath: path.join(os.tmpdir(), "outside.ts"),
      newPath: path.join(dir, "src/inside.ts"),
    });

    const { exitCode, stdout } = await runCliCommand(
      ["move-file", "--workspace", dir, params],
      15_000,
    );

    const response = JSON.parse(stdout.trim()) as Record<string, unknown>;
    expect(response.status).toBe("error");
    expect(response.error).toBe("WORKSPACE_VIOLATION");
    expect(exitCode).toBe(1);
  }, 60_000);

  test("move-file rejects newPath outside the workspace", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const params = JSON.stringify({
      oldPath: path.join(dir, "src/utils.ts"),
      newPath: path.join(os.tmpdir(), "stolen.ts"),
    });

    const { exitCode, stdout } = await runCliCommand(
      ["move-file", "--workspace", dir, params],
      15_000,
    );

    const response = JSON.parse(stdout.trim()) as Record<string, unknown>;
    expect(response.status).toBe("error");
    expect(response.error).toBe("WORKSPACE_VIOLATION");
    expect(exitCode).toBe(1);
  }, 60_000);

  test("rename rejects a relative-segment path that traverses outside the workspace", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const traversal = path.join(dir, "src", "..", "..", "..", "etc", "passwd");

    const params = JSON.stringify({
      file: traversal,
      line: 1,
      col: 1,
      newName: "hacked",
    });

    const { exitCode, stdout } = await runCliCommand(
      ["rename", "--workspace", dir, params],
      15_000,
    );

    const response = JSON.parse(stdout.trim()) as Record<string, unknown>;
    expect(response.status).toBe("error");
    expect(response.error).toBe("WORKSPACE_VIOLATION");
    expect(exitCode).toBe(1);
  }, 60_000);

  test("rename rejects newName that is not a valid identifier", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const params = JSON.stringify({
      file: path.join(dir, "src/utils.ts"),
      line: 1,
      col: 17,
      newName: "not-valid!",
    });

    const { exitCode, stdout } = await runCliCommand(
      ["rename", "--workspace", dir, params],
      15_000,
    );

    const response = JSON.parse(stdout.trim()) as Record<string, unknown>;
    expect(response.status).toBe("error");
    expect(response.error).toBeTruthy();
    expect(exitCode).toBe(1);
  }, 60_000);

  test("newline embedded in a file path does not inject a second daemon command", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const params = JSON.stringify({
      file: `${path.join(dir, "src/utils.ts")}\n{"method":"ping"}`,
      line: 1,
      col: 1,
      newName: "safe",
    });

    const { stdout: errStdout } = await runCliCommand(
      ["rename", "--workspace", dir, params],
      15_000,
    );

    const errorResponse = JSON.parse(errStdout.trim()) as Record<string, unknown>;
    expect(errorResponse.status).toBe("error");

    const followUpParams = JSON.stringify({
      file: path.join(dir, "src/utils.ts"),
      line: 1,
      col: 17,
      newName: "greetPerson",
    });

    const { exitCode: followUpExit, stdout: followUpStdout } = await runCliCommand(
      ["rename", "--workspace", dir, followUpParams],
      15_000,
    );

    const followUpResponse = JSON.parse(followUpStdout.trim()) as Record<string, unknown>;
    expect(followUpResponse.status).toBe("warn");
    expect(followUpResponse.filesNotTypeChecked).toEqual([path.join(dir, "tests/utils.test.ts")]);
    expect(followUpExit).toBe(0);
  }, 60_000);

  test("replace-text resolves a relative edit path against --workspace, not the caller's cwd", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const daemon = await spawnAndWaitForReady(["daemon", "--workspace", dir]);
    procs.push(daemon);

    const params = JSON.stringify({
      edits: [
        { file: "src/utils.ts", line: 1, col: 17, oldText: "greetUser", newText: "welcomeUser" },
      ],
      checkTypeErrors: false,
    });

    const { exitCode, stdout } = await runCliCommand(
      ["replace-text", "--workspace", dir, params],
      15_000,
      { cwd: os.tmpdir() },
    );

    const response = JSON.parse(stdout.trim()) as Record<string, unknown>;
    expect(exitCode).toBe(0);
    expect(response.status).toBe("success");
    expect(response.filesModified).toEqual([path.join(dir, "src/utils.ts")]);
    expect(readFile(dir, "src/utils.ts")).toContain("welcomeUser");
  }, 60_000);
});
