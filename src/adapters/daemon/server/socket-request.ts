import type * as net from 'node:net';
import { z } from 'zod';
import { type DispatchResponse, dispatchRequest } from './dispatcher.js';
import { serialiseResponse } from './serialise-response.js';

const RequestEnvelopeSchema = z.object({
  method: z.string().min(1, 'method is required'),
  params: z.record(z.string(), z.unknown()).default({}),
});

function parseLine(line: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    return { ok: true, value: JSON.parse(line) };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

export async function handleSocketRequest(
  socket: Pick<net.Socket, 'write'>,
  line: string,
  opts: {
    workspace: string;
    buildId: number | null;
    onActivity: () => void;
    onHandled: (method: string, durationMs: number, response: DispatchResponse) => void;
    retire: (requestedUsedAt: unknown) => boolean;
  },
): Promise<void> {
  const start = Date.now();
  let method = 'unknown';
  let response: DispatchResponse;

  const parsed = parseLine(line);
  if (!parsed.ok) {
    response = { status: 'error', error: 'PARSE_ERROR', message: parsed.message };
  } else {
    const envelope = RequestEnvelopeSchema.safeParse(parsed.value);
    if (!envelope.success) {
      const message = envelope.error.issues.map((i) => i.message).join('; ');
      response = { status: 'error', error: 'PARSE_ERROR', message };
    } else {
      method = envelope.data.method;
      if (method === 'ping') {
        response = { status: 'success', buildId: opts.buildId };
      } else if (method === 'retire') {
        response = { status: 'success', retiring: opts.retire(envelope.data.params.usedAt) };
      } else {
        response = await dispatchRequest(envelope.data, opts.workspace, opts.onActivity);
      }
    }
  }

  socket.write(serialiseResponse(response));

  opts.onHandled(method, Date.now() - start, response);
}
