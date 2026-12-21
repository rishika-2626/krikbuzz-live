import WebSocket from "ws";

const startedAt = Date.now();

const socket = new WebSocket(
  "ws://localhost:5001/ws?matchId=demo&since=0",
  {
    autoPong: false,
  }
);

socket.on("open", () => {
  console.log("Connected with automatic pong disabled");
});

socket.on("ping", () => {
  console.log("Received ping — intentionally ignoring it");
});

socket.on("close", (code) => {
  const elapsed =
    (Date.now() - startedAt) / 1000;

  console.log(`Disconnected after ${elapsed.toFixed(1)}s`);
  console.log(`Close code: ${code}`);
});

socket.on("error", (error) => {
  console.error(error);
});