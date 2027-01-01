import type { FileSystem } from '../../../ports/filesystem.js';
import { callDaemon } from './call-daemon.js';
import { ensureDaemon } from './ensure-daemon.js';
import { daemonFiles } from './paths.js';

export async function requestDaemon(
  workspace: string,
  request: object,
  opts: { fs: FileSystem; verbose?: boolean },
): Promise<Record<string, unknown>> {
  const send = async (): Promise<Record<string, unknown>> => {
    await ensureDaemon(workspace, opts);
    return callDaemon(daemonFiles(workspace).socket, request);
  };

  try {
    return await send();
  } catch (err) {
    if (!failedToConnect(err)) throw err;
  }

  return send();
}

function failedToConnect(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const { code } = err as NodeJS.ErrnoException;
  return code === 'ENOENT' || code === 'ECONNREFUSED';
}
