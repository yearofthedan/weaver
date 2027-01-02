import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';

export interface ProcessTreeMarkers {
  parent: string;
  child: string;
  ready: string;
}

export function spawnProcessTree(
  markers: ProcessTreeMarkers,
  opts: { heldBytes?: number } = {},
): ChildProcess {
  const alloc = opts.heldBytes === undefined ? '' : `const held=Buffer.alloc(${opts.heldBytes},1);`;
  const childScript = `${alloc}process.stdout.write('${markers.ready}\\n');setTimeout(()=>{},60000)`;
  const parentScript = [
    "const { spawn } = require('node:child_process');",
    `spawn(process.execPath, ['-e', ${JSON.stringify(childScript)}, '${markers.child}'], { stdio: ['ignore', 'inherit', 'ignore'] });`,
    'setTimeout(() => {}, 60000);',
  ].join('\n');
  return spawn(process.execPath, ['-e', parentScript, markers.parent], {
    stdio: ['ignore', 'pipe', 'ignore'],
    detached: true,
  });
}

export function whenReady(proc: ChildProcess, ready: string): Promise<void> {
  return new Promise((resolve) => {
    let seen = '';
    proc.stdout?.on('data', (chunk: Buffer) => {
      seen += chunk.toString();
      if (seen.includes(ready)) resolve();
    });
  });
}

export function killTree(proc: ChildProcess): void {
  if (proc.pid === undefined) return;
  try {
    process.kill(-proc.pid, 'SIGKILL');
  } catch {
    proc.kill('SIGKILL');
  }
}

export function rowWith<T extends { args: string[] }>(rows: T[], marker: string): T | undefined {
  return rows.find((row) => row.args.includes(marker));
}
