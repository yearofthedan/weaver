import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLogger, type LogEntry } from "./logger.js";
import { daemonFiles } from "./paths.js";

const CACHE_DIR = path.join(os.homedir(), ".cache", "weaver");
const WORKSPACE_A = "/tmp/test-logger-workspace-a";
const WORKSPACE_B = "/tmp/test-logger-workspace-b";
// shortcut: 10 MB duplicated from logger.ts's unexported MAX_LOG_SIZE — revisit if that value changes, since the boundary case below only sits on the boundary while the two agree.
const MAX_LOG_SIZE = 10 * 1024 * 1024;
const TS = "2026-03-21T00:00:00.000Z";

function logLine(entry: LogEntry): string {
  return `${JSON.stringify(entry)}\n`;
}

function sizedEntry(lineBytes: number, method: string): LogEntry {
  const make = (message: string): LogEntry => ({
    ts: TS,
    method,
    durationMs: 1,
    status: "success",
    message,
  });
  return make("a".repeat(lineBytes - logLine(make("")).length));
}

describe("daemonFiles(...).logfile", () => {
  it("returns a .log path inside the cache dir", () => {
    const p = daemonFiles(WORKSPACE_A).logfile;
    expect(p).toMatch(/\.log$/);
    expect(p.startsWith(CACHE_DIR)).toBe(true);
  });

  it("is deterministic", () => {
    expect(daemonFiles(WORKSPACE_A).logfile).toBe(daemonFiles(WORKSPACE_A).logfile);
  });

  it("different workspaces produce different paths", () => {
    expect(daemonFiles(WORKSPACE_A).logfile).not.toBe(daemonFiles(WORKSPACE_B).logfile);
  });
});

describe("createLogger", () => {
  let workspace: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "lb-logger-"));
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  });

  afterEach(() => {
    try {
      fs.unlinkSync(daemonFiles(workspace).logfile);
    } catch {
      // already gone
    }
    fs.rmSync(workspace, { recursive: true, force: true });
  });

  it("creates a log file with mode 0o600", () => {
    const logger = createLogger(workspace);
    const stat = fs.statSync(logger.logPath);
    expect(stat.mode & 0o777).toBe(0o600);
    logger.cleanup();
  });

  it("writes structured JSON lines", () => {
    const logger = createLogger(workspace);
    logger.log({
      ts: "2026-03-21T00:00:00.000Z",
      method: "rename",
      durationMs: 42,
      status: "success",
      filesModified: 3,
    });
    logger.log({
      ts: "2026-03-21T00:00:01.000Z",
      method: "moveFile",
      durationMs: 100,
      status: "error",
      error: "PARSE_ERROR",
      message: "bad input",
    });

    const lines = fs.readFileSync(logger.logPath, "utf8").trim().split("\n");
    expect(lines).toHaveLength(2);

    const first = JSON.parse(lines[0]);
    expect(first).toEqual({
      ts: "2026-03-21T00:00:00.000Z",
      method: "rename",
      durationMs: 42,
      status: "success",
      filesModified: 3,
    });
    expect(first).not.toHaveProperty("ok");

    const second = JSON.parse(lines[1]);
    expect(second).toMatchObject({ status: "error", error: "PARSE_ERROR", message: "bad input" });
    expect(second).not.toHaveProperty("ok");

    logger.cleanup();
  });

  it("truncates the log when an append takes it past the max size", () => {
    const logger = createLogger(workspace);
    const older = sizedEntry(MAX_LOG_SIZE - 1000, "rename");
    const recent = sizedEntry(2000, "final-entry");

    logger.log(older);
    expect(fs.statSync(logger.logPath).size).toBe(MAX_LOG_SIZE - 1000);

    logger.log(recent);

    const content = fs.readFileSync(logger.logPath, "utf8");
    expect(content).toBe(logLine(recent));
    expect(JSON.parse(content)).toMatchObject({ method: "final-entry" });
    expect(content.length).toBeLessThan(logLine(older).length + logLine(recent).length);
    logger.cleanup();
  });

  it("does not truncate a log sitting exactly at the max size", () => {
    const logger = createLogger(workspace);
    const exact = sizedEntry(MAX_LOG_SIZE, "rename");

    logger.log(exact);

    expect(fs.statSync(logger.logPath).size).toBe(MAX_LOG_SIZE);
    expect(fs.readFileSync(logger.logPath, "utf8")).toBe(logLine(exact));
    logger.cleanup();
  });

  it("cleanup removes the log file", () => {
    const logger = createLogger(workspace);
    logger.log({
      ts: "2026-03-21T00:00:00.000Z",
      method: "ping",
      durationMs: 1,
      status: "success",
    });
    expect(fs.existsSync(logger.logPath)).toBe(true);
    logger.cleanup();
    expect(fs.existsSync(logger.logPath)).toBe(false);
  });

  it("does not throw when the log file has been cleaned up", () => {
    const logger = createLogger(workspace);
    logger.cleanup();

    expect(() =>
      logger.log({
        ts: "2026-03-21T00:00:00.000Z",
        method: "rename",
        durationMs: 1,
        status: "success",
      }),
    ).not.toThrow();
  });

  it("logPath matches the workspace's logfile", () => {
    const logger = createLogger(workspace);
    expect(logger.logPath).toBe(daemonFiles(workspace).logfile);
    logger.cleanup();
  });
});
