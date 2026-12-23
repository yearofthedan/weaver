import * as net from "node:net";

export function createRequestServer(
  enqueue: (socket: net.Socket, line: string) => void,
  logError: (err: Error) => void,
): net.Server {
  return net.createServer((socket) => {
    let buf = "";
    socket.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim()) enqueue(socket, line.trim());
      }
    });
    socket.on("error", (err) => logError(err));
  });
}
