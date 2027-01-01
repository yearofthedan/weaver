import { callDaemon } from '../lifecycle/call-daemon.js';

export interface RetireAnswer {
  retiring: boolean;
  reachable: boolean;
}

const UNREACHABLE_CODES = ['ENOENT', 'ECONNREFUSED'];

export async function askRetire(
  sockPath: string,
  usedAt: number,
  timeoutMs: number,
): Promise<RetireAnswer> {
  try {
    const reply = await callDaemon(
      sockPath,
      { method: 'retire', params: { usedAt } },
      timeoutMs,
      timeoutMs,
    );
    return { retiring: reply.retiring === true, reachable: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return {
      retiring: false,
      reachable: !(typeof code === 'string' && UNREACHABLE_CODES.includes(code)),
    };
  }
}
