import type { ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect } from 'vite-plus/test';
import { FIXTURES, PROJECT_ROOT, fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import {
  callDaemonSocket,
  killDaemon,
  sendRawToSocket,
  spawnAndWaitForReady,
} from '../../../__testHelpers__/process-helpers.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { daemonFiles } from '../lifecycle/paths.js';
import { readLockfileAt } from '../lifecycle/read-lockfile-at.js';
import { removeDaemonFiles } from '../lifecycle/remove-daemon-files.js';

const nodeFs = new NodeFileSystem();
const BUDGET_DAEMON = path.join(PROJECT_ROOT, 'src', '__testHelpers__', 'budget-daemon.ts');

const ONE_BYTE = 1;
const END_TIMEOUT_MS = 15_000;
const USE_TIME_TIMEOUT_MS = 5_000;

const TS_CONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ['src/**/*.ts'] });
const UTILS = 'export function greetUser(name: string): string {\n  return `Hello, ${name}`;\n}\n';
const MAIN = 'import { greetUser } from "./utils";\n\nconsole.log(greetUser("World"));\n';

function workspaceFiles(name: string): Record<string, string> {
  return {
    [`${name}/tsconfig.json`]: TS_CONFIG,
    [`${name}/src/utils.ts`]: UTILS,
    [`${name}/src/main.ts`]: MAIN,
  };
}

function lockfileOf(dir: string) {
  const lock = readLockfileAt(daemonFiles(dir).lockfile, nodeFs);
  if (lock === null) throw new Error(`no lockfile in ${dir}`);
  return lock;
}

function endsWithin(proc: ChildProcess, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('the daemon did not end')), timeoutMs);
    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function handledUpTo(dir: string, staleUsedAt: number): Promise<void> {
  const reply = await callDaemonSocket(dir, { method: 'retire', params: { usedAt: staleUsedAt } });
  expect(reply).toMatchObject({ status: 'success', retiring: false });
}

async function usedAtMovedBy(
  dir: string,
  before: number,
  send: () => Promise<unknown>,
): Promise<number> {
  const deadline = Date.now() + USE_TIME_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await send();
    await handledUpTo(dir, before - 1);
    const { usedAt } = lockfileOf(dir);
    if (usedAt !== undefined && usedAt > before) return usedAt;
  }
  throw new Error('the daemon never moved the use time it records');
}

describe('the memory budget', () => {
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

  test('ends an older daemon after one operation, when the budget holds one byte', async ({
    seedInlineFixture,
  }) => {
    const root = await seedInlineFixture({
      ...workspaceFiles('older'),
      ...workspaceFiles('newer'),
    });
    const olderDir = path.join(root, 'older');
    const newerDir = path.join(root, 'newer');
    dirs.push(olderDir, newerDir);

    const older = await spawnAndWaitForReady(['daemon', '--workspace', olderDir]);
    procs.push(older);
    const newer = await spawnAndWaitForReady(
      ['--workspace', newerDir, '--budget', String(ONE_BYTE)],
      { entry: BUDGET_DAEMON },
    );
    procs.push(newer);

    const ended = endsWithin(older, END_TIMEOUT_MS);
    expect(older.exitCode).toBeNull();

    const response = await callDaemonSocket(newerDir, {
      method: 'findReferences',
      params: { file: path.join(newerDir, 'src', 'utils.ts'), line: 1, col: 17 },
    });

    expect(response.status).toBe('success');
    await ended;
    expect(fs.existsSync(daemonFiles(olderDir).lockfile)).toBe(false);
    expect(fs.existsSync(daemonFiles(olderDir).socket)).toBe(false);
  });

  test('records a use after a ping and after a line it cannot read, and none after a declined retire', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);
    const daemon = await spawnAndWaitForReady(['daemon', '--workspace', dir]);
    procs.push(daemon);

    const startedAt = lockfileOf(dir).startedAt;
    expect(lockfileOf(dir).usedAt).toBe(startedAt);

    const afterPing = await usedAtMovedBy(dir, startedAt, () =>
      callDaemonSocket(dir, { method: 'ping', params: {} }),
    );
    const afterMalformed = await usedAtMovedBy(dir, afterPing, () =>
      sendRawToSocket(dir, 'not json {{{'),
    );

    const declined = await callDaemonSocket(dir, {
      method: 'retire',
      params: { usedAt: afterMalformed - 1 },
    });
    await handledUpTo(dir, afterMalformed - 1);

    expect(declined).toMatchObject({ status: 'success', retiring: false });
    expect(lockfileOf(dir).usedAt).toBe(afterMalformed);
  });
});
