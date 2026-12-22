import type { DispatchResponse } from "./dispatcher.js";

/**
 * Serialise a `DispatchResponse` for the socket, newline-terminated.
 *
 * `JSON.stringify` throws on a circular result — a mistake in an operation's
 * return value, not a caller error — so it is guarded here. The guard keeps
 * the wire contract: an unserialisable result still reaches the client as an
 * error envelope rather than leaving it with no response at all.
 */
export function serialiseResponse(response: DispatchResponse): string {
  try {
    return `${JSON.stringify(response)}\n`;
  } catch {
    return `${JSON.stringify({
      status: "error",
      error: "INTERNAL_ERROR",
      message: "response could not be serialised",
    })}\n`;
  }
}
