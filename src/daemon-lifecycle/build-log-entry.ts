import type { DispatchResponse } from "../daemon/dispatcher.js";
import type { LogEntry } from "./logger.js";

const WRITE_METHODS = new Set([
  "rename",
  "moveFile",
  "moveDirectory",
  "moveSymbol",
  "extractFunction",
  "deleteFile",
  "replaceText",
]);

export function buildLogEntry(
  method: string,
  durationMs: number,
  response: DispatchResponse,
): LogEntry {
  const res = response as Record<string, unknown>;
  const status =
    typeof res.status === "string" ? (res.status as "success" | "warn" | "error") : "error";
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    method,
    durationMs,
    status,
  };

  if (status === "error") {
    if (typeof res.error === "string") entry.error = res.error;
    if (typeof res.message === "string") entry.message = res.message;
    if (typeof res.stack === "string") entry.stack = res.stack;
  }

  if (status !== "error" && WRITE_METHODS.has(method)) {
    const modified = res.filesModified;
    if (Array.isArray(modified)) {
      entry.filesModified = modified.length;
    } else if (typeof modified === "number") {
      entry.filesModified = modified;
    }
  }

  return entry;
}
