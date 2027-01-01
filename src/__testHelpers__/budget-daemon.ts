import { runDaemon } from '../adapters/daemon/run/run-daemon.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { TsMorphEngine } from '../ts-engine/engine.js';

const args = process.argv.slice(2);
const workspace = args[args.indexOf('--workspace') + 1];
const budgetBytes = Number(args[args.indexOf('--budget') + 1]);

if (!workspace || !Number.isFinite(budgetBytes)) {
  process.stderr.write('Usage: budget-daemon.ts --workspace <dir> --budget <bytes>\n');
  process.exit(1);
}

await runDaemon({
  workspace,
  fs: new NodeFileSystem(),
  budgetBytes,
  createEngine: (workspaceRoot) => Promise.resolve(new TsMorphEngine(workspaceRoot)),
});
