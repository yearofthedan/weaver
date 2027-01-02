import { describe, expect, it } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { listDaemonLockfiles } from './list-daemon-lockfiles.js';

const CACHE_DIR = '/cache';
const HASH = '0123456789abcdef';
const PID = 12345;
const STARTED_AT = 1_700_000_000_000;
const USED_AT = STARTED_AT + 500;

function lockfile(usedAt?: number): string {
  return JSON.stringify({
    pid: PID,
    startedAt: STARTED_AT,
    ...(usedAt === undefined ? {} : { usedAt }),
  });
}

function cacheWith(files: Record<string, string> = {}, directories: string[] = []) {
  const fs = new InMemoryFileSystem();
  fs.mkdir(CACHE_DIR);
  for (const name of directories) fs.mkdir(`${CACHE_DIR}/${name}`);
  for (const [name, content] of Object.entries(files))
    fs.writeFile(`${CACHE_DIR}/${name}`, content);
  return fs;
}

describe('listDaemonLockfiles', () => {
  it('reads each lockfile and names the socket beside it', () => {
    const fs = cacheWith({ [`${HASH}.pid`]: lockfile(USED_AT) });

    expect(listDaemonLockfiles(fs, CACHE_DIR)).toEqual([
      {
        pid: PID,
        startedAt: STARTED_AT,
        sockPath: `${CACHE_DIR}/${HASH}.sock`,
        usedAt: USED_AT,
      },
    ]);
  });

  it('reads a lockfile without a use time as an older weaver wrote it', () => {
    const fs = cacheWith({ [`${HASH}.pid`]: lockfile() });

    expect(listDaemonLockfiles(fs, CACHE_DIR)).toEqual([
      {
        pid: PID,
        startedAt: STARTED_AT,
        sockPath: `${CACHE_DIR}/${HASH}.sock`,
        usedAt: null,
      },
    ]);
  });

  it('ignores names that are not exactly 16 hex digits and .pid', () => {
    const fs = cacheWith({
      [`x${HASH}.pid`]: lockfile(USED_AT),
      [`${HASH}.pid.1.tmp`]: lockfile(USED_AT),
      [`${HASH}.pid.bak`]: lockfile(USED_AT),
    });

    expect(listDaemonLockfiles(fs, CACHE_DIR)).toEqual([]);
  });

  it('ignores a malformed lockfile and a directory named like one', () => {
    const fs = cacheWith({ [`${HASH}.pid`]: 'not json' }, [`${'f'.repeat(16)}.pid`]);

    expect(listDaemonLockfiles(fs, CACHE_DIR)).toEqual([]);
  });

  it('returns no lockfiles when the cache directory is gone', () => {
    expect(listDaemonLockfiles(new InMemoryFileSystem(), CACHE_DIR)).toEqual([]);
  });
});
