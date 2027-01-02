import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ProcessInfo {
  pid: number;
  ppid: number;
  rssBytes: number;
  args: string[];
}

export interface ProcessListOpts {
  source?: 'proc' | 'ps';
  procRoot?: string;
  psPath?: string;
  timeoutMs?: number;
}

const PROC_ROOT = '/proc';
const PS_PATH = '/bin/ps';
const PS_ARGS = ['-ww', '-eo', 'pid=,ppid=,rss=,args='];
const PS_LINE = /^\s*(\d+)\s+(\d+)\s+(\d+)\s?(.*)$/;
const PID_LINE = /^Pid:\s+(\d+)/m;
const PPID_LINE = /^PPid:\s+(\d+)/m;
const RSS_LINE = /^VmRSS:\s+(\d+)/m;
const DEFAULT_TIMEOUT_MS = 2_000;
const BYTES_PER_KIB = 1024;

export async function readProcesses(opts: ProcessListOpts = {}): Promise<ProcessInfo[] | null> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const source = opts.source ?? (process.platform === 'linux' ? 'proc' : 'ps');
  const read =
    source === 'proc'
      ? readProc(opts.procRoot ?? PROC_ROOT)
      : readPs(opts.psPath ?? PS_PATH, timeoutMs);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([read, expired]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function readProc(root: string): Promise<ProcessInfo[]> {
  const names = await fs.promises.readdir(root);
  const rows = await Promise.all(
    names.filter((name) => /^\d+$/.test(name)).map((name) => readProcEntry(path.join(root, name))),
  );
  return rows.filter((row): row is ProcessInfo => row !== null);
}

async function readProcEntry(dir: string): Promise<ProcessInfo | null> {
  try {
    const status = await fs.promises.readFile(path.join(dir, 'status'), 'utf8');
    const pid = matchNumber(PID_LINE, status);
    const ppid = matchNumber(PPID_LINE, status);
    const rssKib = matchNumber(RSS_LINE, status);
    if (pid === null || ppid === null || rssKib === null) return null;
    const cmdline = await fs.promises.readFile(path.join(dir, 'cmdline'), 'utf8');
    return {
      pid,
      ppid,
      rssBytes: rssKib * BYTES_PER_KIB,
      args: cmdline.split('\0').filter((arg) => arg !== ''),
    };
  } catch {
    return null;
  }
}

function matchNumber(line: RegExp, text: string): number | null {
  const value = line.exec(text)?.[1];
  return value === undefined ? null : Number(value);
}

function readPs(psPath: string, timeoutMs: number): Promise<ProcessInfo[]> {
  return new Promise((resolve, reject) => {
    execFile(
      psPath,
      PS_ARGS,
      { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 },
      (err, stdout) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(parsePs(stdout));
      },
    );
  });
}

function parsePs(output: string): ProcessInfo[] {
  const rows: ProcessInfo[] = [];
  for (const line of output.split('\n')) {
    const match = PS_LINE.exec(line);
    if (match === null) continue;
    rows.push({
      pid: Number(match[1]),
      ppid: Number(match[2]),
      rssBytes: Number(match[3]) * BYTES_PER_KIB,
      args: match[4].split(/\s+/).filter((arg) => arg !== ''),
    });
  }
  return rows;
}
