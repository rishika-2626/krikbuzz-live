import "dotenv/config";

import { createServer } from "node:http";
import { WebSocketServer } from "ws";

import app from "./app.js";

import { prisma } from "./lib/prisma.js";

import {
  seedDemoMatch,
} from "./services/match-seed.service.js";

import {
  startSimulator,
  stopSimulator,
} from "./services/simulator.service.js";

import {
   subscribe,
  unsubscribe,
  broadcastBall,
  finishReplay,
  sendReplayBatch,
} from "./realtime/broadcast.js";

import {
  getBallBatch,
} from "./services/replay.service.js";

import {
  parseSince,
} from "./utils/sequence.js";

import { getMatchSnapshot } from "./services/match.service.js";
import type { LiveBallEvent } from "./types/live.types.js";

import { startHeartbeat } from "./realtime/heartbeat.js";


const PORT = Number(process.env.PORT) || 5001;

const server = createServer(app);

const wss = new WebSocketServer({
  server,
  path: "/ws",
  maxPayload: 16 * 1024,
});
const stopHeartbeat = startHeartbeat(wss);

wss.on("connection", async (socket, request) => {
  const url = new URL(
    request.url ?? "/",
    "http://localhost"
  );

  const matchId = url.searchParams.get("matchId");

  const since = parseSince(
    url.searchParams.get("since") ?? "0"
  );

  if (!matchId || matchId !== "demo") {
    socket.close(1008, "Invalid match ID");
    return;
  }

  if (since === null) {
    socket.close(1008, "Invalid sequence number");
    return;
  }

  socket.on("close", () => {
    unsubscribe(matchId, socket);

    console.log(
      `Client disconnected from match ${matchId}`
    );
  });

  socket.on("error", (error) => {
    console.error("WebSocket error:", error);

    unsubscribe(matchId, socket);
    socket.terminate();
  });

  // Subscribe BEFORE querying historical events.
  // New live events will be buffered.
  subscribe(matchId, socket, since);

  try {
    const match = await prisma.match.findUnique({
      where: {
        id: matchId,
      },
      select: {
        nextSeq: true,
      },
    });

    if (!match || since >= match.nextSeq) {
      unsubscribe(matchId, socket);
      socket.close(1008, "Invalid replay cursor");
      return;
    }

    socket.send(
      JSON.stringify({
        type: "connected",
        matchId,
        since,
      })
    );

    const highWaterMark = match.nextSeq - 1;

let cursor = since;
let replayedCount = 0;

while (cursor < highWaterMark) {
  const batch = await getBallBatch(
    matchId,
    cursor,
    highWaterMark
  );

  if (batch.length === 0) {
    throw new Error("Missing historical deliveries");
  }

  const sent = await sendReplayBatch(
    matchId,
    socket,
    batch
  );

  if (!sent) {
    unsubscribe(matchId, socket);
    socket.terminate();
    return;
  }

  cursor = batch[batch.length - 1].seq;
  replayedCount += batch.length;
}

// Historical replay is complete.
// Flush buffered live events and switch modes.
finishReplay(matchId, socket, []);

console.log(
  `Client connected to ${matchId}, ` +
  `replayed ${replayedCount} balls`
);
  } catch (error) {
    console.error("WebSocket replay failed:", error);

    unsubscribe(matchId, socket);
    socket.close(1011, "Replay failed");
  }
});

async function main(): Promise<void> {
  await prisma.$connect();

  const seed = await seedDemoMatch();

  console.log(
    `Demo match ready: ${seed.deliveries} scripted deliveries`
  );

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);

    startSimulator(async (ball) => {
  let liveEvent: LiveBallEvent | null = null;

  try {
    const snapshot = await getMatchSnapshot(
      ball.matchId
    );

    if (!snapshot) {
      throw new Error("Match snapshot not found");
    }

    if (snapshot.lastSeq !== ball.seq) {
      throw new Error(
        "Ball and snapshot sequence mismatch"
      );
    }

    liveEvent = {
      ...ball,
      snapshot,
    };
  } catch (error) {
    console.error(
      `[Snapshot] Failed for seq=${ball.seq}:`,
      error
    );
  }

  if (liveEvent) {
    broadcastBall(liveEvent);
  } else {
    broadcastBall(ball);
  }

  console.log(
    `[Ball] seq=${ball.seq} ` +
    `cycle=${ball.cycle} ` +
    `innings=${ball.innings} ` +
    `position=${ball.position} ` +
    `runs=${ball.batRuns + ball.extraRuns}`
  );
});
  });
}

let shuttingDown = false;

async function shutdown(): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log("Shutting down server...");

  stopHeartbeat();

  await stopSimulator();

  for (const socket of wss.clients) {
    socket.terminate();
  }

  wss.close();

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });

  await prisma.$disconnect();

  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

main().catch(async (error) => {
  console.error("Server startup failed:", error);

  await prisma.$disconnect();

  process.exit(1);
});