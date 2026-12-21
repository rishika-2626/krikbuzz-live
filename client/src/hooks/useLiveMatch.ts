import { useEffect, useState } from "react";

import { fetchMatch } from "../services/match.service";
import { createMatchSocketUrl } from "../utils/websocket";

import type {
  MatchSnapshot,
  LiveBallEvent,
} from "../types/match";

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

    let lastSeq = 0;
    let snapshotSeq = 0;
    let reconnectAttempts = 0;

    let reconnectTimer:
      | ReturnType<typeof setTimeout>
      | undefined;

    const controller = new AbortController();

    function applySnapshot(snapshot: MatchSnapshot) {
      if (!active) return;

      if (snapshot.lastSeq >= snapshotSeq) {
        snapshotSeq = snapshot.lastSeq;
        setMatch(snapshot);
        setError(null);
      }
    }

    async function refreshSnapshot() {
      try {
        const snapshot = await fetchMatch(
          matchId,
          controller.signal
        );

        applySnapshot(snapshot);
      } catch (err: unknown) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Failed to synchronize match"
        );
      }
    }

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

    function connect() {
      if (!active) return;

      const ws = new WebSocket(
        createMatchSocketUrl(matchId, lastSeq)
      );

      socket = ws;

      ws.onopen = () => {
        if (!active || socket !== ws) return;
      };

      ws.onmessage = (event) => {
        if (!active || socket !== ws) return;

        try {
          const message = JSON.parse(event.data);

          if (message.type === "connected") {
            reconnectAttempts = 0;
            setConnectionStatus("connected");

            // Synchronize once after connecting.
            void refreshSnapshot();

            return;
          }

          if (message.type !== "ball") {
            return;
          }

          const ball =
            message as Partial<LiveBallEvent>;

          const seq = ball.seq;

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

          // Reconnect to recover missing deliveries.
          if (seq !== lastSeq + 1) {
            ws.close(4003, "Sequence gap");
            return;
          }

          if (ball.snapshot !== undefined) {
            if (
              !ball.snapshot ||
              ball.snapshot.id !== matchId ||
              ball.snapshot.lastSeq !== seq ||
              ball.snapshot.cycle !== ball.cycle
            ) {
              ws.close(4002, "Invalid snapshot");
              return;
            }

            applySnapshot(ball.snapshot);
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

    async function initialize() {
      try {
        const snapshot = await fetchMatch(
          matchId,
          controller.signal
        );

        if (!active) return;

        applySnapshot(snapshot);

        lastSeq = snapshot.lastSeq;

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
        setConnectionStatus("disconnected");
      }
    }

    void initialize();

    return () => {
      active = false;

      controller.abort();

      if (reconnectTimer !== undefined) {
        clearTimeout(reconnectTimer);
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