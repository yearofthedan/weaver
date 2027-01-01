import { describe, expect, it, vi } from "vite-plus/test";
import { handleSocketRequest } from "./socket-request.js";

function harness(buildId: number | null = 1700000000000) {
  const socket = { write: vi.fn(() => true) };
  const onActivity = vi.fn();
  const onHandled = vi.fn();
  const handle = (line: string) =>
    handleSocketRequest(socket, line, { workspace: "/workspace", buildId, onActivity, onHandled });
  return { socket, onActivity, onHandled, handle };
}

describe("handleSocketRequest", () => {
  it.each([[1700000000000], [null]])(
    "answers ping with the build id it was given (%s), without counting it as activity",
    async (buildId) => {
      const { socket, onActivity, onHandled, handle } = harness(buildId);

      await handle('{"method":"ping","params":{}}');

      expect(socket.write).toHaveBeenCalledExactlyOnceWith(
        `{"status":"success","buildId":${buildId}}\n`,
      );
      expect(onActivity).not.toHaveBeenCalled();
      expect(onHandled).toHaveBeenCalledExactlyOnceWith("ping", expect.any(Number), {
        status: "success",
        buildId,
      });
    },
  );

  it("reports a dispatched request by its method, with the response it wrote", async () => {
    const { socket, onActivity, onHandled, handle } = harness();

    await handle('{"method":"nope","params":{}}');

    expect(socket.write).toHaveBeenCalledExactlyOnceWith(
      '{"status":"error","error":"UNKNOWN_METHOD","message":"Unknown method: nope"}\n',
    );
    expect(onActivity).toHaveBeenCalledOnce();
    expect(onHandled).toHaveBeenCalledExactlyOnceWith("nope", expect.any(Number), {
      status: "error",
      error: "UNKNOWN_METHOD",
      message: "Unknown method: nope",
    });
  });

  it.each([
    ["invalid JSON", "not json"],
    ["an envelope with no method", '{"params":{}}'],
  ])("reports %s as a PARSE_ERROR from an unknown method", async (_label, line) => {
    const { onActivity, onHandled, handle } = harness();

    await handle(line);

    expect(onActivity).not.toHaveBeenCalled();
    expect(onHandled).toHaveBeenCalledExactlyOnceWith(
      "unknown",
      expect.any(Number),
      expect.objectContaining({ status: "error", error: "PARSE_ERROR" }),
    );
  });
});
