import WebSocket from "ws";

import type { BallEvent } from "../types/ball.types.js";

interface Subscriber {
  socket: WebSocket;
  replaying: boolean;
  buffer: BallEvent[];
  lastSentSeq: number;
}

const subscribers = new Map<
  string,
  Map<WebSocket, Subscriber>
>();

const MAX_BUFFERED_BYTES = 1024 * 1024;
const MAX_REPLAY_BUFFER = 1000;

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

function sendBall(
  subscriber: Subscriber,
  ball: BallEvent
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

  if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
    socket.terminate();
    return false;
  }

  try {
    socket.send(JSON.stringify(ball), (error) => {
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

export function broadcastBall(
  ball: BallEvent
): void {
  const clients = subscribers.get(ball.matchId);

  if (!clients) {
    return;
  }

  for (const subscriber of clients.values()) {
    if (
      subscriber.socket.readyState !== WebSocket.OPEN
    ) {
      unsubscribe(ball.matchId, subscriber.socket);
      continue;
    }

    if (subscriber.replaying) {
      if (
        subscriber.buffer.length >= MAX_REPLAY_BUFFER
      ) {
        subscriber.socket.terminate();
        unsubscribe(ball.matchId, subscriber.socket);
        continue;
      }

      subscriber.buffer.push(ball);
      continue;
    }

    if (!sendBall(subscriber, ball)) {
      unsubscribe(ball.matchId, subscriber.socket);
    }
  }
}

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
    if (!sendBall(subscriber, ball)) {
      unsubscribe(matchId, socket);
      return;
    }
  }

  // Sort and flush events received during replay.
  subscriber.buffer.sort((a, b) => a.seq - b.seq);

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

export function getSubscriberCount(
  matchId: string
): number {
  return subscribers.get(matchId)?.size ?? 0;
}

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

    // Allow the socket's outgoing buffer to drain.
    const deadline = Date.now() + 10000;

    while (socket.bufferedAmount > 256 * 1024) {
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

    if (!sendBall(subscriber, ball)) {
      return false;
    }
  }

  return true;
}