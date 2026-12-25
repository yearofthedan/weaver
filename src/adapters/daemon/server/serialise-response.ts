import type { DispatchResponse } from "./dispatcher.js";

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
