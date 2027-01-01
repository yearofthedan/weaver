import { spawn } from 'node:child_process';
import type { FileSystem } from '../../../ports/filesystem.js';
import { readBuildId } from './build-id.js';
import { callDaemon } from './call-daemon.js';
import { CLI_ENTRY } from './cli-entry.js';
import { isDaemonAlive } from './is-daemon-alive.js';
import { isSameBuild } from './is-same-build.js';
import { daemonFiles } from './paths.js';
import { removeDaemonFiles } from './remove-daemon-files.js';
import { stopDaemon } from './stop-daemon.js';

let buildVerified = false;

export async function ensureDaemon(
  absWorkspace: string,
  opts: { fs: FileSystem; verbose?: boolean },
): Promise<void> {
  const { fs, verbose = false } = opts;
  const sockPath = daemonFiles(absWorkspace).socket;

  if (fs.exists(sockPath) && !isDaemonAlive(absWorkspace, fs)) {
    removeDaemonFiles(absWorkspace, fs);
    buildVerified = false;
  }

  if (isDaemonAlive(absWorkspace, fs)) {
    if (buildVerified) return;

    try {
      const ping = await callDaemon(sockPath, { method: 'ping', params: {} }, 10_000);
      if (isSameBuild(ping.buildId, readBuildId())) {
        buildVerified = true;
        return;
      }
      await stopDaemon(absWorkspace, { fs });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ECONNREFUSED') {
        buildVerified = true;
        return;
      }
      removeDaemonFiles(absWorkspace, fs);
    }
  }

  await spawnDaemon(absWorkspace, verbose);
  buildVerified = true;
}

function spawnDaemon(absWorkspace: string, verbose: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [CLI_ENTRY, 'daemon', '--workspace', absWorkspace];
    if (verbose) args.push('--verbose');
    const child = spawn(process.execPath, args, {
      stdio: ['ignore', 'ignore', 'pipe'],
      detached: true,
    });

    let stderrBuf = '';
    let consumed = 0;

    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for daemon ready signal'));
    }, 30_000);

    const onExit = (code: number | null) => {
      clearTimeout(timer);
      reject(new Error(`Daemon exited unexpectedly with code ${code}`));
    };

    const onData = (chunk: Buffer) => {
      stderrBuf += chunk.toString();
      while (stderrBuf.indexOf('\n', consumed) !== -1) {
        const newline = stderrBuf.indexOf('\n', consumed);
        const line = stderrBuf.slice(consumed, newline).trim();
        consumed = newline + 1;
        try {
          const msg = JSON.parse(line);
          if (msg.status === 'ready') {
            clearTimeout(timer);
            child.stderr.off('data', onData);
            child.off('exit', onExit);
            child.stderr.destroy();
            child.unref();
            resolve();
            return;
          }
        } catch {}
      }
    };

    child.stderr.on('data', onData);
    child.on('exit', onExit);
  });
}
