import { type ChildProcess, spawn } from "node:child_process";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { daemonFiles } from "../daemon-lifecycle/paths.js";
import { PROJECT_ROOT } from "./helpers.js";

const TSX_BIN = path.join(PROJECT_ROOT, "node_modules", ".bin", "tsx");
const CLI_ENTRY = path.join(PROJECT_ROOT, "src", "adapters", "cli", "cli.ts");

export function spawnAndWaitForReady(
  args: string[],
  opts: { timeoutMs?: number; pipeStdin?: boolean; cwd?: string } = {},
): Promise<ChildProcess> {
  const { timeoutMs = 30_000, pipeStdin = false, cwd } = opts;
  return new Promise((resolve, reject) => {
    const child = spawn(TSX_BIN, [CLI_ENTRY, ...args], {
      stdio: [pipeStdin ? "pipe" : "ignore", "pipe", "pipe"],
      env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
      ...(cwd ? { cwd } : {}),
    });

    let stderrBuf = "";

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Timed out waiting for ready signal after ${timeoutMs}ms`));
    }, timeoutMs);

    if (!child.stderr) throw new Error("child.stderr is null");
    child.stderr.on("data", (chunk: Buffer) => {
      stderrBuf += chunk.toString();
      for (const line of stderrBuf.split("\n")) {
        try {
          const msg = JSON.parse(line.trim());
          if (msg.status === "ready") {
            clearTimeout(timer);
            resolve(child);
          }
        } catch {}
      }
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Process exited early with code ${code}`));
    });
  });
}

export function waitForDaemon(dir: string, timeoutMs = 30_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    const sockPath = daemonFiles(dir).socket;
    const poll = () => {
      if (fs.existsSync(sockPath)) {
        resolve();
      } else if (Date.now() >= deadline) {
        reject(new Error(`Timed out waiting for daemon socket after ${timeoutMs}ms`));
      } else {
        setTimeout(poll, 100);
      }
    };
    poll();
  });
}

export function killDaemon(dir: string): void {
  const pidPath = daemonFiles(dir).lockfile;
  try {
    const raw = fs.readFileSync(pidPath, "utf8").trim();
    const parsed = JSON.parse(raw) as unknown;
    const pid =
      typeof parsed === "object" && parsed !== null
        ? (parsed as Record<string, unknown>).pid
        : undefined;
    if (typeof pid === "number" && !Number.isNaN(pid)) {
      try {
        process.kill(pid, "SIGTERM");
      } catch {}
    }
  } catch {}
}

export function callDaemonSocket(
  dir: string,
  req: { method: string; params: Record<string, unknown> },
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(daemonFiles(dir).socket);
    let buf = "";

    socket.on("connect", () => {
      socket.write(`${JSON.stringify(req)}\n`);
    });

    socket.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      const nl = buf.indexOf("\n");
      if (nl !== -1) {
        try {
          resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>);
        } catch (e) {
          reject(e);
        }
        socket.destroy();
      }
    });

    socket.on("error", reject);
  });
}

export const BUILT_CLI_ENTRY = path.join(PROJECT_ROOT, "dist", "adapters", "cli", "cli.js");

export function runBuiltCliCommand(
  args: string[],
  timeoutMs = 30_000,
  opts: { cwd?: string } = {},
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  if (!fs.existsSync(BUILT_CLI_ENTRY)) {
    return Promise.reject(new Error(`Built CLI not found at ${BUILT_CLI_ENTRY}. Run: pnpm build`));
  }
  return runOneShot(process.execPath, [BUILT_CLI_ENTRY, ...args], timeoutMs, opts);
}

export function runCliCommand(
  args: string[],
  timeoutMs = 10_000,
  opts: { cwd?: string } = {},
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return runOneShot(TSX_BIN, [CLI_ENTRY, ...args], timeoutMs, opts);
}

function runOneShot(
  bin: string,
  argv: string[],
  timeoutMs: number,
  opts: { cwd?: string },
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, argv, {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
      ...(opts.cwd ? { cwd: opts.cwd } : {}),
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`CLI command timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.on("exit", (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code ?? 0, stdout, stderr });
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}
