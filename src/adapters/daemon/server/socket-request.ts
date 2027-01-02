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
    onHandled: (
      method: string,
      durationMs: number,
      response: DispatchResponse,
      parsed: boolean,
    ) => void;
    retire: (requestedUsedAt: unknown) => boolean;
  },
): Promise<void> {
  const start = Date.now();
  let method = 'unknown';
  let parsed = false;
  let response: DispatchResponse;

  const parsedLine = parseLine(line);
  if (!parsedLine.ok) {
    response = { status: 'error', error: 'PARSE_ERROR', message: parsedLine.message };
  } else {
    const envelope = RequestEnvelopeSchema.safeParse(parsedLine.value);
    if (!envelope.success) {
      const message = envelope.error.issues.map((i) => i.message).join('; ');
      response = { status: 'error', error: 'PARSE_ERROR', message };
    } else {
      parsed = true;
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

  opts.onHandled(method, Date.now() - start, response, parsed);
}
