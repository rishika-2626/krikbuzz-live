import { useEffect, useState } from "react";

import { fetchMatch } from "../services/match.service";
import { createMatchSocketUrl } from "../utils/websocket";

import type {
  MatchSnapshot,
  LiveBallEvent,
} from "../types/match";

const INACTIVITY_TIMEOUT_MS = 15_000;
const WATCHDOG_INTERVAL_MS = 5_000;

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export function useLiveMatch(matchId: string) {
  const [match, setMatch] =
    useState<MatchSnapshot | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");

  useEffect(() => {
    let active = true;
    let socket: WebSocket | null = null;

    let lastMessageAt = Date.now();

    let lastSeq = 0;
    let snapshotSeq = 0;
    let reconnectAttempts = 0;
    let initialAttempts = 0;

    let refreshing = false;
    let refreshRequested = false;

    let reconnectTimer:
      | ReturnType<typeof setTimeout>
      | undefined;

    let initialRetryTimer:
      | ReturnType<typeof setTimeout>
      | undefined;

    const controller = new AbortController();

    // Apply snapshots without overwriting newer state.
    function applySnapshot(snapshot: MatchSnapshot) {
      if (!active) return;

      if (snapshot.lastSeq >= snapshotSeq) {
        snapshotSeq = snapshot.lastSeq;
        setMatch(snapshot);
        setError(null);
      }
    }

    // Synchronize when replay finishes or a live
    // delivery arrives without a snapshot.
    async function refreshSnapshot() {
      refreshRequested = true;

      if (refreshing || !active) {
        return;
      }

      refreshing = true;

      try {
        while (refreshRequested && active) {
          refreshRequested = false;

          const snapshot = await fetchMatch(
            matchId,
            controller.signal
          );

          applySnapshot(snapshot);
        }
      } catch (err: unknown) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Failed to synchronize match"
        );
      } finally {
        refreshing = false;
      }
    }

    // Reconnect using exponential backoff.
    function scheduleReconnect() {
      if (!active || reconnectTimer !== undefined) {
        return;
      }

      setConnectionStatus("reconnecting");

      const delay = Math.min(
        1000 * 2 ** reconnectAttempts,
        15000
      );

      reconnectAttempts++;

      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, delay);
    }

    // Establish a WebSocket connection using the
    // last successfully received sequence number.
    function connect() {
      if (!active) return;

      const ws = new WebSocket(
        createMatchSocketUrl(matchId, lastSeq)
      );

      socket = ws;
      lastMessageAt = Date.now();

      let replayComplete = false;

      ws.onopen = () => {
        if (!active || socket !== ws) return;

        lastMessageAt = Date.now();
      };

      ws.onmessage = (event) => {
        if (!active || socket !== ws) return;

        lastMessageAt = Date.now();

        try {
          const message = JSON.parse(event.data);

          // Connection accepted, but replay may
          // still be in progress.
          if (message.type === "connected") {
            return;
          }

          // Historical replay and buffered events
          // have been delivered.
          if (message.type === "replay_complete") {
            if (
              message.matchId !== matchId ||
              message.lastSeq !== lastSeq
            ) {
              ws.close(4003, "Replay sequence mismatch");
              return;
            }

            replayComplete = true;
            reconnectAttempts = 0;

            setConnectionStatus("connected");

            // Synchronize only if our displayed
            // snapshot is behind the replay cursor.
            if (snapshotSeq < lastSeq) {
              void refreshSnapshot();
            }

            return;
          }

          // Ignore unrelated control messages.
          if (message.type !== "ball") {
            return;
          }

          const ball =
            message as Partial<LiveBallEvent>;

          const seq = ball.seq;

          // Validate the incoming delivery.
          if (
            ball.matchId !== matchId ||
            typeof seq !== "number" ||
            !Number.isSafeInteger(seq) ||
            seq < 1
          ) {
            ws.close(4002, "Invalid ball event");
            return;
          }

          // Ignore duplicate deliveries.
          if (seq <= lastSeq) {
            return;
          }

          // Never silently skip a missing delivery.
          if (seq !== lastSeq + 1) {
            ws.close(4003, "Sequence gap");
            return;
          }

          if (ball.snapshot !== undefined) {
            // Validate snapshot consistency.
            if (
              !ball.snapshot ||
              ball.snapshot.id !== matchId ||
              ball.snapshot.lastSeq !== seq ||
              ball.snapshot.cycle !== ball.cycle
            ) {
              ws.close(4002, "Invalid snapshot");
              return;
            }

            // Normal live update: no HTTP request.
            applySnapshot(ball.snapshot);
          } else if (
            replayComplete &&
            seq > snapshotSeq
          ) {
            // A live delivery arrived without its
            // snapshot. Recover using the REST API.
            void refreshSnapshot();
          }

          lastSeq = seq;
        } catch {
          ws.close(4002, "Invalid message");
        }
      };

      ws.onerror = () => {
        if (!active || socket !== ws) return;

        ws.close();
      };

      ws.onclose = () => {
        if (!active || socket !== ws) return;

        socket = null;
        scheduleReconnect();
      };
    }

    // Fetch the initial snapshot, with automatic
    // retries if the backend is unavailable.
    async function initialize() {
      if (!active) return;

      try {
        const snapshot = await fetchMatch(
          matchId,
          controller.signal
        );

        if (!active) return;

        applySnapshot(snapshot);

        lastSeq = snapshot.lastSeq;
        initialAttempts = 0;

        setLoading(false);

        connect();
      } catch (err: unknown) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Failed to load match"
        );

        setLoading(false);
        setConnectionStatus("reconnecting");

        const delay = Math.min(
          1000 * 2 ** initialAttempts,
          15000
        );

        initialAttempts++;

        initialRetryTimer = setTimeout(() => {
          initialRetryTimer = undefined;

          void initialize();
        }, delay);
      }
    }

    // Detect silent WebSocket failures.
    // Created once per effect, not once per retry.
    const watchdogTimer = setInterval(() => {
      if (!active || !socket) {
        return;
      }

      if (
        socket.readyState !== WebSocket.OPEN &&
        socket.readyState !== WebSocket.CONNECTING
      ) {
        return;
      }

      const inactiveFor =
        Date.now() - lastMessageAt;

      if (inactiveFor >= INACTIVITY_TIMEOUT_MS) {
        console.warn(
          `WebSocket inactive for ${inactiveFor}ms. Reconnecting...`
        );

        setConnectionStatus("reconnecting");

        // Detach the stale socket so its callbacks
        // cannot interfere with the new connection.
        const staleSocket = socket;
        socket = null;

        staleSocket.close(4004, "Connection inactive");

        scheduleReconnect();
      }
    }, WATCHDOG_INTERVAL_MS);

    // Start the initial connection process.
    void initialize();

    // Clean up requests, timers and sockets when
    // the component unmounts.
    return () => {
      active = false;

      clearInterval(watchdogTimer);

      controller.abort();

      if (reconnectTimer !== undefined) {
        clearTimeout(reconnectTimer);
      }

      if (initialRetryTimer !== undefined) {
        clearTimeout(initialRetryTimer);
      }

      if (socket) {
        socket.close();
      }
    };
  }, [matchId]);

  return {
    match,
    loading,
    error,
    connectionStatus,
  };
}