import "dotenv/config";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import app from "./app.js";

const PORT = Number(process.env.PORT) || 5001;

const server = createServer(app);

const wss = new WebSocketServer({
  server,
  path: "/ws",
  maxPayload: 16 * 1024
});

wss.on("connection", (socket, request) => {
  const url = new URL(
    request.url || "/ws",
    "http://localhost"
  );

  const matchId = url.searchParams.get("matchId");
  const since = Number(url.searchParams.get("since") ?? "0");

  if (!matchId || !Number.isSafeInteger(since) || since < 0) {
    socket.close(1008, "Invalid connection parameters");
    return;
  }

  console.log(`Client connected: ${matchId}, since=${since}`);

  socket.send(JSON.stringify({
    type: "connected",
    matchId,
    since
  }));

  socket.on("close", () => {
    console.log("Client disconnected");
  });

  socket.on("error", (error) => {
    console.error("WebSocket error:", error.message);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});