import WebSocket, { WebSocketServer } from "ws";

const HEARTBEAT_INTERVAL_MS = 30_000;

export function startHeartbeat(
  wss: WebSocketServer
): () => void {
  const alive = new WeakMap<WebSocket, boolean>();

  function registerSocket(socket: WebSocket) {
    alive.set(socket, true);

    socket.on("pong", () => {
      alive.set(socket, true);
    });
  }

  wss.on("connection", registerSocket);

  const timer = setInterval(() => {
    for (const socket of wss.clients) {
      if (socket.readyState !== WebSocket.OPEN) {
        continue;
      }

      if (alive.get(socket) === false) {
        socket.terminate();
        continue;
      }

      alive.set(socket, false);

      socket.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  return () => {
    clearInterval(timer);

    wss.off("connection", registerSocket);
  };
}