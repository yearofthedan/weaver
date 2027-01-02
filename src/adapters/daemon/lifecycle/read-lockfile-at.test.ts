import { describe, expect, it } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { readLockfileAt } from './read-lockfile-at.js';

const LOCK_PATH = '/cache/0123456789abcdef.pid';
const PID = 12345;
const STARTED_AT = 1_700_000_000_000;

function readLockfileWith(content: string) {
  const fs = new InMemoryFileSystem();
  fs.writeFile(LOCK_PATH, content);
  return readLockfileAt(LOCK_PATH, fs);
}

describe('readLockfileAt', () => {
  it('reads the pid, the start time and the use time', () => {
    const content = `{"pid":${PID},"startedAt":${STARTED_AT},"usedAt":${STARTED_AT + 500}}`;

    expect(readLockfileWith(content)).toEqual({
      pid: PID,
      startedAt: STARTED_AT,
      usedAt: STARTED_AT + 500,
    });
  });

  it('reads a lockfile without a use time, as an older weaver wrote it', () => {
    const content = `{"pid":${PID},"startedAt":${STARTED_AT}}`;

    expect(readLockfileWith(content)).toEqual({
      pid: PID,
      startedAt: STARTED_AT,
      usedAt: undefined,
    });
  });

  it('reads nothing when no file is there', () => {
    expect(readLockfileAt(LOCK_PATH, new InMemoryFileSystem())).toBeNull();
  });

  it.each([
    ['a pid of zero', `{"pid":0,"startedAt":${STARTED_AT}}`],
    ['a negative pid', `{"pid":-1,"startedAt":${STARTED_AT}}`],
    ['a pid that is not a whole number', `{"pid":${PID + 0.5},"startedAt":${STARTED_AT}}`],
    ['a pid that is not a number', `{"pid":"${PID}","startedAt":${STARTED_AT}}`],
    ['a start time that is not a number', `{"pid":${PID},"startedAt":"recently"}`],
    ['a use time that is not a number', `{"pid":${PID},"startedAt":${STARTED_AT},"usedAt":"soon"}`],
    ['a use time that overflowed', `{"pid":${PID},"startedAt":${STARTED_AT},"usedAt":1e999}`],
  ])('reads nothing from a lockfile with %s', (_label, content) => {
    expect(readLockfileWith(content)).toBeNull();
  });

  it.each([
    ['a file that is not JSON', 'not json {{{'],
    ['an array', '[1,2,3]'],
    ['an empty file', ''],
    ['null', 'null'],
    ['a number', '42'],
  ])('reads nothing from %s', (_label, content) => {
    expect(readLockfileWith(content)).toBeNull();
  });
});
