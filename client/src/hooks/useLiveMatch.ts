import { useEffect, useState } from "react";

import { fetchMatch } from "../services/match.service";
import { createMatchSocketUrl } from "../utils/websocket";

import type {
  MatchSnapshot,
  BallEvent,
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
      ReturnType<typeof setTimeout> | undefined;

    let refreshing = false;
    let refreshRequested = false;

    const controller = new AbortController();


    async function refreshSnapshot() {
      refreshRequested = true;

      if (refreshing || !active) return;

      refreshing = true;

      try {
        while (refreshRequested && active) {
          refreshRequested = false;

          const snapshot = await fetchMatch(
            matchId,
            controller.signal
          );

          if (!active) return;

          // Never replace a newer snapshot with an older one.
          if (snapshot.lastSeq >= snapshotSeq) {
            snapshotSeq = snapshot.lastSeq;
            setMatch(snapshot);
          }

          setError(null);
        }
      } catch (err: unknown) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Failed to update match"
        );
      } finally {
        refreshing = false;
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

        reconnectAttempts = 0;
        setConnectionStatus("connected");

        void refreshSnapshot();
      };

      ws.onmessage = (event) => {
        if (!active || socket !== ws) return;

        try {
          const message = JSON.parse(event.data);

          if (message.type !== "ball") return;

          const ball = message as BallEvent;

          if (
            ball.matchId !== matchId ||
            !Number.isSafeInteger(ball.seq) ||
            ball.seq < 1
          ) {
            ws.close(1002, "Invalid ball event");
            return;
          }

          // Ignore duplicate deliveries.
          if (ball.seq <= lastSeq) return;

          // Recover missing deliveries through replay.
          if (ball.seq !== lastSeq + 1) {
            ws.close(1000, "Sequence gap");
            return;
          }

          lastSeq = ball.seq;

          void refreshSnapshot();
        } catch {
          ws.close(1002, "Invalid message");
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

        setMatch(snapshot);

        lastSeq = snapshot.lastSeq;
        snapshotSeq = snapshot.lastSeq;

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