import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { runLifecycle } from "./lifecycle.js";

describe("two daemons started for one workspace", () => {
  let dir: string;
  let sockPath: string;
  let pidPath: string;
  const servers: net.Server[] = [];

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "weaver-lifecycle-"));
    sockPath = path.join(dir, "d.sock");
    pidPath = path.join(dir, "d.pid");
  });

  afterEach(() => {
    for (const server of servers.splice(0)) server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  async function start(pid: number): Promise<() => void> {
    fs.rmSync(sockPath, { force: true });
    const server = net.createServer();
    servers.push(server);
    const shutdown = await runLifecycle({
      sockPath,
      pidPath,
      pid,
      fs: new NodeFileSystem(),
      host: { onSignal: () => {}, exit: () => {} },
      startServer: () => server,
      startWatcher: () => ({ stop: async () => {} }),
      signalReady: () => {},
    });
    if (!server.listening) await new Promise((resolve) => server.once("listening", resolve));
    return shutdown;
  }

  function connects(): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = net.createConnection(sockPath);
      socket.on("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.on("error", () => resolve(false));
    });
  }

  it("keeps the second reachable when the first exits on its own", async () => {
    const shutDownFirst = await start(11111);
    await start(22222);

    shutDownFirst();

    expect(JSON.parse(fs.readFileSync(pidPath, "utf8"))).toMatchObject({ pid: 22222 });
    expect(await connects()).toBe(true);
  });
});
