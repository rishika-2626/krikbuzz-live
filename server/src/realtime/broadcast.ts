
import WebSocket from "ws";

import type { BallEvent } from "../types/ball.types.js";
import type { ChatEvent } from "../types/chat.types.js";
// --------------------------------------------------
// Serialized delivery
// --------------------------------------------------

interface SerializedBall {
  seq: number;
  payload: string;
  byteLength: number;
}

interface Subscriber {
  socket: WebSocket;
  replaying: boolean;
  buffer: SerializedBall[];
  lastSentSeq: number;
}

const subscribers = new Map<
  string,
  Map<WebSocket, Subscriber>
>();

const MAX_BUFFERED_BYTES = 1024 * 1024;
const MAX_REPLAY_BUFFER = 1000;

// --------------------------------------------------
// Serialize a delivery once
// --------------------------------------------------

function serializeBall(
  ball: BallEvent
): SerializedBall {
  const payload = JSON.stringify(ball);

  return {
    seq: ball.seq,
    payload,
    byteLength: Buffer.byteLength(payload, "utf8"),
  };
}

// --------------------------------------------------
// Subscriber management
// --------------------------------------------------

export function subscribe(
  matchId: string,
  socket: WebSocket,
  since: number
): void {
  let clients = subscribers.get(matchId);

  if (!clients) {
    clients = new Map();
    subscribers.set(matchId, clients);
  }

  clients.set(socket, {
    socket,
    replaying: true,
    buffer: [],
    lastSentSeq: since,
  });
}

export function unsubscribe(
  matchId: string,
  socket: WebSocket
): void {
  const clients = subscribers.get(matchId);

  if (!clients) {
    return;
  }

  clients.delete(socket);

  if (clients.size === 0) {
    subscribers.delete(matchId);
  }
}

// --------------------------------------------------
// Send an already serialized delivery
// --------------------------------------------------

function sendBall(
  subscriber: Subscriber,
  ball: SerializedBall
): boolean {
  const { socket } = subscriber;

  // Skip duplicate or already received events.
  if (ball.seq <= subscriber.lastSentSeq) {
    return true;
  }

  if (socket.readyState !== WebSocket.OPEN) {
    return false;
  }

  // Never silently skip a missing sequence.
  if (ball.seq !== subscriber.lastSentSeq + 1) {
    socket.terminate();
    return false;
  }

  // Check projected outgoing buffer size,
  // including the payload about to be sent.
  if (
    socket.bufferedAmount + ball.byteLength >
    MAX_BUFFERED_BYTES
  ) {
    socket.terminate();
    return false;
  }

  try {
    socket.send(ball.payload, (error) => {
      if (error) {
        socket.terminate();
      }
    });

    subscriber.lastSentSeq = ball.seq;

    return true;
  } catch {
    socket.terminate();
    return false;
  }
}

// --------------------------------------------------
// Broadcast a live delivery
// --------------------------------------------------

export function broadcastBall(
  ball: BallEvent
): void {
  const clients = subscribers.get(ball.matchId);

  if (!clients || clients.size === 0) {
    return;
  }

  // Serialize once, regardless of subscriber count.
  const serialized = serializeBall(ball);

  for (const subscriber of clients.values()) {
    if (
      subscriber.socket.readyState !== WebSocket.OPEN
    ) {
      unsubscribe(
        ball.matchId,
        subscriber.socket
      );

      continue;
    }

    if (subscriber.replaying) {
      if (
        subscriber.buffer.length >=
        MAX_REPLAY_BUFFER
      ) {
        subscriber.socket.terminate();

        unsubscribe(
          ball.matchId,
          subscriber.socket
        );

        continue;
      }

      // Reuse the same serialized object.
      subscriber.buffer.push(serialized);

      continue;
    }

    if (!sendBall(subscriber, serialized)) {
      unsubscribe(
        ball.matchId,
        subscriber.socket
      );
    }
  }
}

// --------------------------------------------------
// Complete historical replay
// --------------------------------------------------

export function finishReplay(
  matchId: string,
  socket: WebSocket,
  historicalBalls: BallEvent[]
): void {
  const subscriber =
    subscribers.get(matchId)?.get(socket);

  if (!subscriber) {
    return;
  }

  // Send historical events first.
  for (const ball of historicalBalls) {
    if (
      !sendBall(
        subscriber,
        serializeBall(ball)
      )
    ) {
      unsubscribe(matchId, socket);
      return;
    }
  }

  // Sort and flush buffered live events.
  subscriber.buffer.sort(
    (a, b) => a.seq - b.seq
  );

  for (const ball of subscriber.buffer) {
    if (!sendBall(subscriber, ball)) {
      unsubscribe(matchId, socket);
      return;
    }
  }

  subscriber.buffer = [];

  if (socket.readyState !== WebSocket.OPEN) {
    unsubscribe(matchId, socket);
    return;
  }

  try {
    socket.send(
      JSON.stringify({
        type: "replay_complete",
        matchId,
        lastSeq: subscriber.lastSentSeq,
      }),
      (error) => {
        if (error) {
          socket.terminate();
        }
      }
    );

    subscriber.replaying = false;
  } catch {
    unsubscribe(matchId, socket);
    socket.terminate();
  }
}

// --------------------------------------------------
// Subscriber count
// --------------------------------------------------

export function getSubscriberCount(
  matchId: string
): number {
  return subscribers.get(matchId)?.size ?? 0;
}

// --------------------------------------------------
// Send bounded historical replay batches
// --------------------------------------------------

export async function sendReplayBatch(
  matchId: string,
  socket: WebSocket,
  balls: BallEvent[]
): Promise<boolean> {
  const subscriber =
    subscribers.get(matchId)?.get(socket);

  if (!subscriber) {
    return false;
  }

  for (const ball of balls) {
    if (socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    // Allow the outgoing buffer to drain.
    const deadline = Date.now() + 10000;

    while (
      socket.bufferedAmount > 256 * 1024
    ) {
      if (
        socket.readyState !== WebSocket.OPEN ||
        Date.now() >= deadline
      ) {
        socket.terminate();
        return false;
      }

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10);
      });
    }

    if (
      !sendBall(
        subscriber,
        serializeBall(ball)
      )
    ) {
      return false;
    }
  }

  return true;
}


export function broadcastChatMessage(
  event: ChatEvent
): void {
  const room = subscribers.get(event.matchId);

  if (!room || room.size === 0) {
    return;
  }

  // Serialize once for all connected clients.
  const payload = JSON.stringify(event);
  const byteLength = Buffer.byteLength(payload);

  for (const subscriber of room.values()) {
    const socket = subscriber.socket;

    if (socket.readyState !== WebSocket.OPEN) {
      continue;
    }

    // Avoid interfering with historical ball replay.
    if (subscriber.replaying) {
      continue;
    }

    if (
      socket.bufferedAmount + byteLength >
      MAX_BUFFERED_BYTES
    ) {
      // Prioritize cricket ball delivery over chat.
      continue;
    }

    try {
      socket.send(payload, (error) => {
        if (error) {
          socket.terminate();
        }
      });
    } catch {
      socket.terminate();
    }
  }
}

