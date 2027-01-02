import { runDaemon } from '../adapters/daemon/run/run-daemon.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { TsMorphEngine } from '../ts-engine/engine.js';

const args = process.argv.slice(2);

function flag(name: string): string | undefined {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args[at + 1];
}

function numberFlag(name: string): number | undefined {
  const value = flag(name);
  return value === undefined ? undefined : Number(value);
}

function timingFlags(prefix: string): { timeoutMs: number; intervalMs: number } | undefined {
  const timeoutMs = numberFlag(`--${prefix}-timeout`);
  return timeoutMs === undefined ? undefined : { timeoutMs, intervalMs: 100 };
}

const workspace = flag('--workspace');

if (!workspace) {
  process.stderr.write(
    'Usage: tuned-daemon.ts --workspace <dir> [--budget <bytes>] [--exit-timeout <ms>] [--check-stop-timeout <ms>]\n',
  );
  process.exit(1);
}

await runDaemon({
  workspace,
  fs: new NodeFileSystem(),
  budgetBytes: numberFlag('--budget'),
  idleExit: timingFlags('exit'),
  idleCheckStop: timingFlags('check-stop'),
  createEngine: (workspaceRoot) => Promise.resolve(new TsMorphEngine(workspaceRoot)),
});
