import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { isDaemonAlive } from './is-daemon-alive.js';
import { daemonFiles } from './paths.js';
import { removeDaemonFiles } from './remove-daemon-files.js';

const nodeFs = new NodeFileSystem();

const WORKSPACE_A = '/tmp/test-workspace-alpha';
const WORKSPACE_B = '/tmp/test-workspace-beta';
const CACHE_DIR = path.join(os.homedir(), '.cache', 'weaver');

describe('daemonFiles', () => {
  it('returns a .sock path inside the cache dir', () => {
    const p = daemonFiles(WORKSPACE_A).socket;
    expect(p).toMatch(/\.sock$/);
    expect(p.startsWith(CACHE_DIR)).toBe(true);
  });

  it('returns a .pid path inside the cache dir', () => {
    const p = daemonFiles(WORKSPACE_A).lockfile;
    expect(p).toMatch(/\.pid$/);
    expect(p.startsWith(CACHE_DIR)).toBe(true);
  });

  it('is deterministic — same workspace → same path', () => {
    expect(daemonFiles(WORKSPACE_A).socket).toBe(daemonFiles(WORKSPACE_A).socket);
    expect(daemonFiles(WORKSPACE_A).lockfile).toBe(daemonFiles(WORKSPACE_A).lockfile);
  });

  it('different workspaces → different paths', () => {
    expect(daemonFiles(WORKSPACE_A).socket).not.toBe(daemonFiles(WORKSPACE_B).socket);
    expect(daemonFiles(WORKSPACE_A).lockfile).not.toBe(daemonFiles(WORKSPACE_B).lockfile);
  });

  it('puts every file directly inside dir, the cache directory', () => {
    const { dir, socket, lockfile, logfile } = daemonFiles(WORKSPACE_A);
    expect(dir).toBe(CACHE_DIR);
    expect([socket, lockfile, logfile].map((p) => path.dirname(p))).toEqual([dir, dir, dir]);
  });

  it('socket and lockfile paths are different for the same workspace', () => {
    expect(daemonFiles(WORKSPACE_A).socket).not.toBe(daemonFiles(WORKSPACE_A).lockfile);
  });

  it('keeps the cache directory inside the test home, not the real one', () => {
    expect(daemonFiles(WORKSPACE_A).dir).toBe(path.join(os.homedir(), '.cache', 'weaver'));
    expect(os.homedir().startsWith(os.tmpdir())).toBe(true);
  });
});

describe('isDaemonAlive', () => {
  const testWorkspace = '/tmp/test-daemon-alive-workspace';

  beforeEach(() => {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    removeDaemonFiles(testWorkspace, nodeFs);
  });

  afterEach(() => {
    removeDaemonFiles(testWorkspace, nodeFs);
  });

  it('returns false when no lockfile exists', () => {
    expect(isDaemonAlive(testWorkspace, nodeFs)).toBe(false);
  });

  it('returns false when lockfile is malformed (not JSON)', () => {
    fs.writeFileSync(daemonFiles(testWorkspace).lockfile, 'not-a-pid');
    expect(isDaemonAlive(testWorkspace, nodeFs)).toBe(false);
  });

  it('returns false when lockfile contains a non-existent PID', () => {
    fs.writeFileSync(
      daemonFiles(testWorkspace).lockfile,
      JSON.stringify({ pid: 999999999, startedAt: Date.now() }),
    );
    expect(isDaemonAlive(testWorkspace, nodeFs)).toBe(false);
  });

  it('returns true when lockfile has a live PID and socket file exists', () => {
    fs.mkdirSync(path.dirname(daemonFiles(testWorkspace).socket), { recursive: true });
    fs.writeFileSync(daemonFiles(testWorkspace).socket, '');
    fs.writeFileSync(
      daemonFiles(testWorkspace).lockfile,
      JSON.stringify({ pid: process.pid, startedAt: Date.now() }),
    );
    expect(isDaemonAlive(testWorkspace, nodeFs)).toBe(true);
  });

  it('returns false when lockfile has a live PID but socket file is missing', () => {
    fs.writeFileSync(
      daemonFiles(testWorkspace).lockfile,
      JSON.stringify({ pid: process.pid, startedAt: Date.now() }),
    );
    expect(isDaemonAlive(testWorkspace, nodeFs)).toBe(false);
  });

  it.each([
    ['a non-object JSON value', '42'],
    ['a JSON object missing pid', JSON.stringify({ startedAt: 1234 })],
    ['a JSON object missing startedAt', JSON.stringify({ pid: 123 })],
  ])('returns false when lockfile content is %s', (_label, lockfileContent) => {
    const memFs = new InMemoryFileSystem();
    memFs.writeFile(daemonFiles(testWorkspace).lockfile, lockfileContent);
    expect(isDaemonAlive(testWorkspace, memFs)).toBe(false);
  });

  it('returns false when lockfile pid is a numeric string, even if it names a live PID and a socket file exists', () => {
    const memFs = new InMemoryFileSystem();
    memFs.writeFile(daemonFiles(testWorkspace).socket, '');
    memFs.writeFile(
      daemonFiles(testWorkspace).lockfile,
      JSON.stringify({ pid: String(process.pid), startedAt: Date.now() }),
    );
    expect(isDaemonAlive(testWorkspace, memFs)).toBe(false);
  });

  it('returns false when lockfile has a non-existent PID even if a stale socket file exists', () => {
    const memFs = new InMemoryFileSystem();
    memFs.writeFile(daemonFiles(testWorkspace).socket, '');
    memFs.writeFile(
      daemonFiles(testWorkspace).lockfile,
      JSON.stringify({ pid: 999999999, startedAt: Date.now() }),
    );
    expect(isDaemonAlive(testWorkspace, memFs)).toBe(false);
  });
});

describe('removeDaemonFiles', () => {
  const testWorkspace = '/tmp/test-daemon-remove-workspace';

  beforeEach(() => {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  });

  afterEach(() => {
    removeDaemonFiles(testWorkspace, nodeFs);
  });

  it('removes socket and lockfile when they exist', () => {
    fs.writeFileSync(daemonFiles(testWorkspace).socket, '');
    fs.writeFileSync(daemonFiles(testWorkspace).lockfile, '');
    removeDaemonFiles(testWorkspace, nodeFs);
    expect(fs.existsSync(daemonFiles(testWorkspace).socket)).toBe(false);
    expect(fs.existsSync(daemonFiles(testWorkspace).lockfile)).toBe(false);
  });

  it('does not throw when files do not exist', () => {
    expect(() => removeDaemonFiles(testWorkspace, nodeFs)).not.toThrow();
  });
});
