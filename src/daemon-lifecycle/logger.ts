import * as fs from "node:fs";
import { daemonFiles } from "./paths.js";

const MAX_LOG_SIZE = 10 * 1024 * 1024;

const { O_WRONLY, O_CREAT, O_TRUNC, O_APPEND, O_NOFOLLOW } = fs.constants;
const FRESH_APPEND_NO_SYMLINK = O_WRONLY | O_CREAT | O_TRUNC | O_APPEND | O_NOFOLLOW;

export interface LogEntry {
  ts: string;
  method: string;
  durationMs: number;
  status: "success" | "warn" | "error";
  error?: string;
  message?: string;
  filesModified?: number;
  stack?: string;
}

export interface DaemonLogger {
  log(entry: LogEntry): void;
  cleanup(): void;
  readonly logPath: string;
}

export function createLogger(workspace: string): DaemonLogger {
  const logPath = daemonFiles(workspace).logfile;
  const fd = fs.openSync(logPath, FRESH_APPEND_NO_SYMLINK, 0o600);

  return {
    logPath,

    log(entry: LogEntry): void {
      try {
        const line = `${JSON.stringify(entry)}\n`;
        fs.appendFileSync(fd, line);

        const stat = fs.fstatSync(fd);
        if (stat.size > MAX_LOG_SIZE) {
          truncateFromHead(logPath, fd, stat.size);
        }
      } catch {}
    },

    cleanup(): void {
      try {
        fs.closeSync(fd);
      } catch {}
      try {
        fs.unlinkSync(logPath);
      } catch {}
    },
  };
}

function truncateFromHead(logPath: string, fd: number, currentSize: number): void {
  try {
    const content = fs.readFileSync(logPath, "utf8");
    const halfway = Math.floor(currentSize / 2);
    const nextNewline = content.indexOf("\n", halfway);
    if (nextNewline === -1) return;
    const trimmed = content.slice(nextNewline + 1);
    fs.ftruncateSync(fd, 0);
    fs.appendFileSync(fd, trimmed);
  } catch {}
}
