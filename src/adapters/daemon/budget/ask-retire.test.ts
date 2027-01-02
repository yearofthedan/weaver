import { spawn } from 'node:child_process';
import { once } from 'node:events';
import * as path from 'node:path';
import { afterEach, describe, expect } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import type { RetireProbe, RetireReply } from '../../../__testHelpers__/retire-probe.js';
import { startRetireProbe } from '../../../__testHelpers__/retire-probe.js';
import { askRetire } from './ask-retire.js';

const USED_AT = 1_700_000_000_500;

async function leaveSocketBehindAt(sockPath: string): Promise<void> {
  const script = `const net = require('node:net');
const server = net.createServer();
server.listen(${JSON.stringify(sockPath)}, () => process.kill(process.pid, 'SIGKILL'));`;
  const child = spawn(process.execPath, ['-e', script], { stdio: 'ignore' });
  await once(child, 'exit');
}

describe('askRetire', () => {
  const probes: RetireProbe[] = [];

  afterEach(async () => {
    for (const probe of probes.splice(0)) await probe.close();
  });

  async function probeAt(dir: string, reply: RetireReply): Promise<RetireProbe> {
    const probe = await startRetireProbe(path.join(dir, 'daemon.sock'), reply);
    probes.push(probe);
    return probe;
  }

  test('reports an agreement, and asks with the use time it was given', async ({ dir }) => {
    const probe = await probeAt(dir, 'agrees');

    const answer = await askRetire(path.join(dir, 'daemon.sock'), USED_AT, 1_000);

    expect(answer).toEqual({ retiring: true, reachable: true });
    expect(probe.asked).toEqual([USED_AT]);
  });

  test('reports a decline as reached, and not retiring', async ({ dir }) => {
    await probeAt(dir, 'declines');

    expect(await askRetire(path.join(dir, 'daemon.sock'), USED_AT, 1_000)).toEqual({
      retiring: false,
      reachable: true,
    });
  });

  test('reports an answer that says nothing of retiring as reached, and not retiring', async ({
    dir,
  }) => {
    await probeAt(dir, 'unfielded');

    expect(await askRetire(path.join(dir, 'daemon.sock'), USED_AT, 1_000)).toEqual({
      retiring: false,
      reachable: true,
    });
  });

  test('reports a daemon with no socket there as unreachable', async ({ dir }) => {
    expect(await askRetire(path.join(dir, 'gone.sock'), USED_AT, 1_000)).toEqual({
      retiring: false,
      reachable: false,
    });
  });

  test('reports a socket a killed daemon left behind as unreachable', async ({ dir }) => {
    const sockPath = path.join(dir, 'stale.sock');
    await leaveSocketBehindAt(sockPath);

    expect(await askRetire(sockPath, USED_AT, 1_000)).toEqual({
      retiring: false,
      reachable: false,
    });
  });

  test('reports a daemon that closes without a reply as reached, and not retiring', async ({
    dir,
  }) => {
    await probeAt(dir, 'closes');

    expect(await askRetire(path.join(dir, 'daemon.sock'), USED_AT, 1_000)).toEqual({
      retiring: false,
      reachable: true,
    });
  });

  test('treats an answer that never finishes as reached, and not retiring', async ({ dir }) => {
    const probe = await probeAt(dir, 'partial');

    expect(await askRetire(path.join(dir, 'daemon.sock'), USED_AT, 50)).toEqual({
      retiring: false,
      reachable: true,
    });
    expect(probe.asked).toEqual([USED_AT]);
  });

  test('stops asking a daemon that keeps sending bytes without finishing, and closes the connection', async ({
    dir,
  }) => {
    const probe = await probeAt(dir, 'dribbles');

    expect(await askRetire(path.join(dir, 'daemon.sock'), USED_AT, 1_000)).toEqual({
      retiring: false,
      reachable: true,
    });

    await Promise.all(probe.connectionsClosed);
  }, 5_000);
});
