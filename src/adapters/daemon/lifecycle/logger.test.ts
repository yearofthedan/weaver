import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import { createLogger, type LogEntry } from './logger.js';
import { daemonFiles } from './paths.js';

const CACHE_DIR = path.join(os.homedir(), '.cache', 'weaver');
const WORKSPACE_A = '/tmp/test-logger-workspace-a';
const WORKSPACE_B = '/tmp/test-logger-workspace-b';
// shortcut: 10 MB duplicated from logger.ts's unexported MAX_LOG_SIZE — revisit if that value changes, since the boundary case below only sits on the boundary while the two agree.
const MAX_LOG_SIZE = 10 * 1024 * 1024;
const TS = '2026-03-21T00:00:00.000Z';

function logLine(entry: LogEntry): string {
  return `${JSON.stringify(entry)}\n`;
}

function sizedEntry(lineBytes: number, method: string): LogEntry {
  const make = (message: string): LogEntry => ({
    ts: TS,
    method,
    durationMs: 1,
    status: 'success',
    message,
  });
  return make('a'.repeat(lineBytes - logLine(make('')).length));
}

describe('daemonFiles(...).logfile', () => {
  it('returns a .log path inside the cache dir', () => {
    const p = daemonFiles(WORKSPACE_A).logfile;
    expect(p).toMatch(/\.log$/);
    expect(p.startsWith(CACHE_DIR)).toBe(true);
  });

  it('is deterministic', () => {
    expect(daemonFiles(WORKSPACE_A).logfile).toBe(daemonFiles(WORKSPACE_A).logfile);
  });

  it('different workspaces produce different paths', () => {
    expect(daemonFiles(WORKSPACE_A).logfile).not.toBe(daemonFiles(WORKSPACE_B).logfile);
  });
});

describe('createLogger', () => {
  beforeEach(() => {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  });

  test.afterEach(({ dir }) => {
    fs.rmSync(daemonFiles(dir).logfile, { force: true });
  });

  test('creates a log file with mode 0o600', ({ dir }) => {
    const logger = createLogger(dir);
    const stat = fs.statSync(logger.logPath);
    expect(stat.mode & 0o777).toBe(0o600);
    logger.cleanup();
  });

  test('writes structured JSON lines', ({ dir }) => {
    const logger = createLogger(dir);
    logger.log({
      ts: '2026-03-21T00:00:00.000Z',
      method: 'rename',
      durationMs: 42,
      status: 'success',
      filesModified: 3,
    });
    logger.log({
      ts: '2026-03-21T00:00:01.000Z',
      method: 'moveFile',
      durationMs: 100,
      status: 'error',
      error: 'PARSE_ERROR',
      message: 'bad input',
    });

    const lines = fs.readFileSync(logger.logPath, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(2);

    const first = JSON.parse(lines[0]);
    expect(first).toEqual({
      ts: '2026-03-21T00:00:00.000Z',
      method: 'rename',
      durationMs: 42,
      status: 'success',
      filesModified: 3,
    });
    expect(first).not.toHaveProperty('ok');

    const second = JSON.parse(lines[1]);
    expect(second).toMatchObject({ status: 'error', error: 'PARSE_ERROR', message: 'bad input' });
    expect(second).not.toHaveProperty('ok');

    logger.cleanup();
  });

  test('truncates the log when an append takes it past the max size', ({ dir }) => {
    const logger = createLogger(dir);
    const older = sizedEntry(MAX_LOG_SIZE - 1000, 'rename');
    const recent = sizedEntry(2000, 'final-entry');

    logger.log(older);
    expect(fs.statSync(logger.logPath).size).toBe(MAX_LOG_SIZE - 1000);

    logger.log(recent);

    const content = fs.readFileSync(logger.logPath, 'utf8');
    expect(content).toBe(logLine(recent));
    logger.cleanup();
  });

  test('does not truncate a log sitting exactly at the max size', ({ dir }) => {
    const logger = createLogger(dir);
    const exact = sizedEntry(MAX_LOG_SIZE, 'rename');

    logger.log(exact);

    expect(fs.statSync(logger.logPath).size).toBe(MAX_LOG_SIZE);
    expect(fs.readFileSync(logger.logPath, 'utf8')).toBe(logLine(exact));
    logger.cleanup();
  });

  test('keeps the recent entries each time the log crosses the max size', ({ dir }) => {
    const logger = createLogger(dir);
    const appendUpTo = (from: number, to: number) => {
      for (let i = from; i <= to; i++) logger.log(sizedEntry(1024 * 1024, `entry-${i}`));
    };
    const loggedMethods = () => {
      const content = fs.readFileSync(logger.logPath, 'utf8');
      expect(content).not.toContain('\0');
      return content
        .trimEnd()
        .split('\n')
        .map((line) => (JSON.parse(line) as LogEntry).method);
    };

    appendUpTo(1, 12);
    expect(loggedMethods()).toEqual([
      'entry-7',
      'entry-8',
      'entry-9',
      'entry-10',
      'entry-11',
      'entry-12',
    ]);

    appendUpTo(13, 18);
    expect(loggedMethods()).toEqual([
      'entry-13',
      'entry-14',
      'entry-15',
      'entry-16',
      'entry-17',
      'entry-18',
    ]);
    logger.cleanup();
  });

  test('trims a log whose entries are mostly three-byte characters', ({ dir }) => {
    const logger = createLogger(dir);
    const wide = (method: string): LogEntry => ({
      ts: TS,
      method,
      durationMs: 1,
      status: 'success',
      message: '€'.repeat(350 * 1024),
    });

    for (let i = 1; i <= 12; i++) logger.log(wide(`entry-${i}`));

    expect(fs.statSync(logger.logPath).size).toBeLessThanOrEqual(MAX_LOG_SIZE);
    logger.cleanup();
  });

  test('starts from an empty log when an earlier daemon left one', ({ dir }) => {
    fs.writeFileSync(daemonFiles(dir).logfile, 'left behind\n');

    const logger = createLogger(dir);

    expect(fs.readFileSync(logger.logPath, 'utf8')).toBe('');
    logger.cleanup();
  });

  test('refuses a symlink at the log path and leaves its target alone', ({ dir }) => {
    const target = path.join(dir, 'target.txt');
    fs.writeFileSync(target, 'keep me');
    fs.symlinkSync(target, daemonFiles(dir).logfile);

    expect(() => createLogger(dir)).toThrow(/ELOOP/);

    expect(fs.readFileSync(target, 'utf8')).toBe('keep me');
  });

  test('cleanup removes the log file', ({ dir }) => {
    const logger = createLogger(dir);
    logger.log({
      ts: '2026-03-21T00:00:00.000Z',
      method: 'ping',
      durationMs: 1,
      status: 'success',
    });
    expect(fs.existsSync(logger.logPath)).toBe(true);
    logger.cleanup();
    expect(fs.existsSync(logger.logPath)).toBe(false);
  });

  test('does not throw when the log file has been cleaned up', ({ dir }) => {
    const logger = createLogger(dir);
    logger.cleanup();

    expect(() =>
      logger.log({
        ts: '2026-03-21T00:00:00.000Z',
        method: 'rename',
        durationMs: 1,
        status: 'success',
      }),
    ).not.toThrow();
  });

  test("logPath matches the workspace's logfile", ({ dir }) => {
    const logger = createLogger(dir);
    expect(logger.logPath).toBe(daemonFiles(dir).logfile);
    logger.cleanup();
  });
});
