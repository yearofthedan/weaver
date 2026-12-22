import { spawn } from "node:child_process";
import * as net from "node:net";
import type { FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { CLI_ENTRY, isSameBuild, readBuildId } from "./build-id.js";
import { isDaemonAlive, removeDaemonFiles, stopDaemon } from "./daemon.js";
import { daemonFiles } from "./paths.js";

let buildVerified = false;

const defaultFs = new NodeFileSystem();

export async function ensureDaemon(
  absWorkspace: string,
  fs: FileSystem = defaultFs,
): Promise<void> {
  const sockPath = daemonFiles(absWorkspace).socket;

  if (fs.exists(sockPath) && !isDaemonAlive(absWorkspace, fs)) {
    removeDaemonFiles(absWorkspace, fs);
    buildVerified = false;
  }

  if (isDaemonAlive(absWorkspace, fs)) {
    if (buildVerified) return;

    try {
      const ping = await callDaemon(sockPath, { method: "ping", params: {} }, 10_000);
      if (isSameBuild(ping.buildId, readBuildId())) {
        buildVerified = true;
        return;
      }
      await stopDaemon(absWorkspace, { fs });
    } catch {
      buildVerified = true;
      return;
    }
  }

  const verbose = process.env.WEAVER_VERBOSE === "1";
  await spawnDaemon(absWorkspace, { verbose });
  buildVerified = true;
}

export function callDaemon(
  sockPath: string,
  req: object,
  timeoutMs = 30_000,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(sockPath);
    let buf = "";

    socket.setTimeout(timeoutMs);

    socket.on("timeout", () => {
      socket.destroy(new Error(`callDaemon timed out after ${timeoutMs}ms`));
    });

    socket.on("connect", () => {
      socket.write(`${JSON.stringify(req)}\n`);
    });

    socket.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      const nl = buf.indexOf("\n");
      if (nl !== -1) {
        try {
          resolve(JSON.parse(buf.slice(0, nl)));
        } catch (e) {
          reject(e);
        }
        socket.destroy();
      }
    });

    socket.on("error", reject);
  });
}

function spawnDaemon(absWorkspace: string, opts: { verbose?: boolean } = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [CLI_ENTRY, "daemon", "--workspace", absWorkspace];
    if (opts.verbose) args.push("--verbose");
    const child = spawn(process.execPath, args, {
      stdio: ["ignore", "ignore", "pipe"],
      detached: true,
    });

    let stderrBuf = "";
    let consumed = 0;

    const timer = setTimeout(() => {
      reject(new Error("Timed out waiting for daemon ready signal"));
    }, 30_000);

    const onExit = (code: number | null) => {
      clearTimeout(timer);
      reject(new Error(`Daemon exited unexpectedly with code ${code}`));
    };

    const onData = (chunk: Buffer) => {
      stderrBuf += chunk.toString();
      while (stderrBuf.indexOf("\n", consumed) !== -1) {
        const newline = stderrBuf.indexOf("\n", consumed);
        const line = stderrBuf.slice(consumed, newline).trim();
        consumed = newline + 1;
        try {
          const msg = JSON.parse(line);
          if (msg.status === "ready") {
            clearTimeout(timer);
            child.stderr.off("data", onData);
            child.off("exit", onExit);
            child.stderr.destroy();
            child.unref();
            resolve();
            return;
          }
        } catch {}
      }
    };

    child.stderr.on("data", onData);
    child.on("exit", onExit);
  });
}
