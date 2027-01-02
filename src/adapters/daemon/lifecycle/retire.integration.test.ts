import type { ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as net from 'node:net';
import { afterEach, describe, expect } from 'vite-plus/test';
import {
  FIXTURES,
  type FixtureName,
  fixtureTest as test,
} from '../../../__testHelpers__/helpers.js';
import {
  callDaemonSocket,
  killDaemon,
  spawnAndWaitForReady,
} from '../../../__testHelpers__/process-helpers.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { daemonFiles } from './paths.js';
import { removeDaemonFiles } from './remove-daemon-files.js';

const nodeFs = new NodeFileSystem();
const MATCHES = 20_000;
const BIG_FILE = `${Array.from({ length: MATCHES }, (_, i) => `export const v${i} = ${i};`).join('\n')}\n`;
const BIG_SEARCH = {
  method: 'searchText',
  params: { pattern: 'export const v', maxResults: MATCHES * 2 },
};

interface Connection {
  socket: net.Socket;
  waitForBytes: () => Promise<void>;
  nextReply: () => Promise<Record<string, unknown>>;
  close: () => void;
}

function openConnection(socketPath: string): Promise<Connection> {
  const socket = net.createConnection(socketPath);
  let buf = '';
  let bytes = 0;
  socket.on('data', (chunk: Buffer) => {
    bytes += chunk.length;
    buf += chunk.toString();
  });
  const nextLine = async (): Promise<string> => {
    for (;;) {
      const nl = buf.indexOf('\n');
      if (nl !== -1) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        return line;
      }
      await new Promise<void>((resolve) => socket.once('data', () => resolve()));
    }
  };
  return new Promise<Connection>((resolve, reject) => {
    socket.once('connect', () =>
      resolve({
        socket,
        waitForBytes: () =>
          new Promise<void>((settle) => {
            if (bytes > 0) {
              settle();
              return;
            }
            socket.once('data', () => settle());
          }),
        nextReply: async () => JSON.parse(await nextLine()) as Record<string, unknown>,
        close: () => socket.destroy(),
      }),
    );
    socket.once('error', reject);
  });
}

function send(connection: Connection, request: object): void {
  connection.socket.write(`${JSON.stringify(request)}\n`);
}

function usedAtOf(dir: string): number {
  const lock = JSON.parse(fs.readFileSync(daemonFiles(dir).lockfile, 'utf8')) as {
    usedAt: number;
  };
  return lock.usedAt;
}

function pidOf(dir: string): number {
  const lock = JSON.parse(fs.readFileSync(daemonFiles(dir).lockfile, 'utf8')) as { pid: number };
  return lock.pid;
}

function exitCode(proc: ChildProcess): Promise<number | null> {
  return new Promise((resolve) => proc.once('exit', (code) => resolve(code)));
}

describe('the retire request', () => {
  const dirs: string[] = [];
  const procs: ChildProcess[] = [];

  afterEach(() => {
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    for (const dir of dirs.splice(0)) {
      killDaemon(dir);
      removeDaemonFiles(dir, nodeFs);
      fs.rmSync(daemonFiles(dir).logfile, { force: true });
    }
  });

  async function start(
    seedNamedFixture: (name: FixtureName) => Promise<string>,
    seedInlineFixture: (files: Record<string, string>) => Promise<string>,
  ) {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);
    await seedInlineFixture({ 'src/big.ts': BIG_FILE });
    const proc = await spawnAndWaitForReady(['daemon', '--workspace', dir]);
    procs.push(proc);
    return { dir, proc };
  }

  test('removes its files the moment it agrees, still serves a connected caller, then exits', async ({
    seedNamedFixture,
    seedInlineFixture,
  }) => {
    const { dir, proc } = await start(seedNamedFixture, seedInlineFixture);
    const pid = pidOf(dir);
    const exited = exitCode(proc);
    const caller = await openConnection(daemonFiles(dir).socket);

    send(caller, { method: 'retire', params: { usedAt: usedAtOf(dir) } });

    expect(await caller.nextReply()).toEqual({ status: 'success', retiring: true });
    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(false);
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(false);

    send(caller, BIG_SEARCH);
    const reply = await caller.nextReply();
    expect(reply).toMatchObject({ status: 'success', truncated: false });
    expect((reply.matches as unknown[]).length).toBe(MATCHES);

    caller.close();
    expect(await exited).toBe(0);
    expect(() => process.kill(pid, 0)).toThrow();
  });

  test('leaves the files of a new daemon started while it retires', async ({
    seedNamedFixture,
    seedInlineFixture,
  }) => {
    const { dir, proc } = await start(seedNamedFixture, seedInlineFixture);
    const retiredPid = pidOf(dir);
    const exited = exitCode(proc);
    const caller = await openConnection(daemonFiles(dir).socket);
    send(caller, { method: 'retire', params: { usedAt: usedAtOf(dir) } });
    expect(await caller.nextReply()).toEqual({ status: 'success', retiring: true });

    const successor = await spawnAndWaitForReady(['daemon', '--workspace', dir]);
    procs.push(successor);
    const successorPid = pidOf(dir);
    expect(successorPid).not.toBe(retiredPid);

    caller.close();
    expect(await exited).toBe(0);

    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(true);
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(true);
    expect(pidOf(dir)).toBe(successorPid);
    expect(() => process.kill(successorPid, 0)).not.toThrow();
    expect(await callDaemonSocket(dir, { method: 'ping', params: {} })).toMatchObject({
      status: 'success',
    });
  });

  test('agrees with at least one of two askers at once, every round', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);

    for (let round = 0; round < 20; round++) {
      const proc = await spawnAndWaitForReady(['daemon', '--workspace', dir]);
      procs.push(proc);
      const exited = exitCode(proc);
      const [first, second] = await Promise.all([
        openConnection(daemonFiles(dir).socket),
        openConnection(daemonFiles(dir).socket),
      ]);

      const request = { method: 'retire', params: { usedAt: usedAtOf(dir) } };
      send(first, request);
      send(second, request);

      const replies = await Promise.all([first.nextReply(), second.nextReply()]);
      expect(
        replies.some((reply) => reply.retiring === true),
        `round ${round}`,
      ).toBe(true);

      first.close();
      second.close();
      expect(await exited).toBe(0);
    }
  });

  test('declines while another caller has connected', async ({
    seedNamedFixture,
    seedInlineFixture,
  }) => {
    const { dir } = await start(seedNamedFixture, seedInlineFixture);
    const pid = pidOf(dir);
    const caller = await openConnection(daemonFiles(dir).socket);
    const asker = await openConnection(daemonFiles(dir).socket);

    send(asker, { method: 'retire', params: { usedAt: usedAtOf(dir) } });

    expect(await asker.nextReply()).toEqual({ status: 'success', retiring: false });
    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(true);
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(true);
    expect(() => process.kill(pid, 0)).not.toThrow();

    caller.close();
    asker.close();
  });

  test('declines while a request is running, and leaves its reply whole', async ({
    seedNamedFixture,
    seedInlineFixture,
  }) => {
    const { dir } = await start(seedNamedFixture, seedInlineFixture);
    const pid = pidOf(dir);
    const reader = await openConnection(daemonFiles(dir).socket);
    const asker = await openConnection(daemonFiles(dir).socket);
    const usedBefore = usedAtOf(dir);

    send(reader, BIG_SEARCH);
    send(asker, { method: 'retire', params: { usedAt: usedBefore } });

    expect(await asker.nextReply()).toEqual({ status: 'success', retiring: false });
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(true);
    expect(() => process.kill(pid, 0)).not.toThrow();

    const reply = await reader.nextReply();
    expect(reply).toMatchObject({ status: 'success', truncated: false });
    expect((reply.matches as unknown[]).length).toBe(MATCHES);

    reader.close();
    asker.close();
  });

  test('declines while another caller has not read its reply, and leaves that reply whole', async ({
    seedNamedFixture,
    seedInlineFixture,
  }) => {
    const { dir } = await start(seedNamedFixture, seedInlineFixture);
    const pid = pidOf(dir);
    const reader = await openConnection(daemonFiles(dir).socket);
    send(reader, BIG_SEARCH);
    await reader.waitForBytes();
    reader.socket.pause();
    const asker = await openConnection(daemonFiles(dir).socket);

    send(asker, { method: 'retire', params: { usedAt: usedAtOf(dir) } });

    expect(await asker.nextReply()).toEqual({ status: 'success', retiring: false });
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(true);

    reader.socket.resume();
    const reply = await reader.nextReply();
    expect(reply).toMatchObject({ status: 'success', truncated: false });
    expect((reply.matches as unknown[]).length).toBe(MATCHES);
    expect(() => process.kill(pid, 0)).not.toThrow();

    reader.close();
    asker.close();
  });
});
