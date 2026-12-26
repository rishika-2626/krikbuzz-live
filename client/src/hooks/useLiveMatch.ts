
import { useEffect, useState } from "react";

import { fetchMatch } from "../services/match.service";
import {
  loadMatchSnapshot,
  saveMatchSnapshot,
} from "../services/offline-storage.service";
import { createMatchSocketUrl } from "../utils/websocket";
import { applyMatchUpdate } from "../utils/match-update";

import type {
  MatchSnapshot,
  LiveBallEvent,
} from "../types/match";
import { useLiveChat } from "./useLiveChat";

import {
  isChatEvent,
  chatEventToMessage,
} from "../utils/chat";

const INACTIVITY_TIMEOUT_MS = 15_000;
const WATCHDOG_INTERVAL_MS = 5_000;
const MAX_PENDING_UPDATES = 500;

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export function useLiveMatch(matchId: string) {
  const [match, setMatch] =
    useState<MatchSnapshot | null>(null);

  const [loading, setLoading] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [usingSavedSnapshot, setUsingSavedSnapshot] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");
const [previousMatchId, setPreviousMatchId] =
  useState(matchId);

// Reset displayed state only when the match changes.
if (previousMatchId !== matchId) {
  setPreviousMatchId(matchId);
  setMatch(null);
  setLoading(true);
  setError(null);
  setLastUpdatedAt(null);
  setUsingSavedSnapshot(false);
  setConnectionStatus("connecting");
}
  const {
    messages: chatMessages,
    loading: chatLoading,
    error: chatError,
    addMessage: addChatMessage,
    retry: retryChat,
  } = useLiveChat(matchId, connectionStatus);

 useEffect(() => {
  let active = true;
  let authoritative = false;

  let socket: WebSocket | null = null;

    let lastMessageAt = Date.now();
    let lastBallAt = Date.now();
    let livePhase = false;
    let initializing = false;
    let offline = !navigator.onLine;

    let lastSeq = 0;

    let currentSnapshot: MatchSnapshot | null =
      null;

    let reconnectAttempts = 0;
    let initialAttempts = 0;

    let refreshing = false;

    const pendingUpdates =
      new Map<number, LiveBallEvent>();

    let reconnectTimer:
      | ReturnType<typeof setTimeout>
      | undefined;

    let initialRetryTimer:
      | ReturnType<typeof setTimeout>
      | undefined;

    let refreshRetryTimer:
      | ReturnType<typeof setTimeout>
      | undefined;

    const controller = new AbortController();

    // --------------------------------------------------
    // Publish authoritative state
    // --------------------------------------------------

    function publishSnapshot(
      snapshot: MatchSnapshot
    ) {
      if (!active) return;

      if (snapshot.id !== matchId) {
        throw new Error("Invalid snapshot identity");
      }

      if (
        currentSnapshot &&
        snapshot.lastSeq < currentSnapshot.lastSeq
      ) {
        return;
      }

      currentSnapshot = snapshot;

      setMatch(snapshot);
      setError(null);
      setUsingSavedSnapshot(false);
      setLastUpdatedAt(Date.now());
      // The simulation produces a snapshot approximately every two seconds.
      // Storage failures must not interrupt live updates.
      void saveMatchSnapshot(snapshot);
    }

    async function restoreSavedSnapshot() {
      if (!active || authoritative || currentSnapshot) return;
      const saved = await loadMatchSnapshot(matchId);
      if (!active || authoritative || currentSnapshot) return;
      if (
        saved && saved.matchId === matchId &&
        saved.snapshot?.id === matchId &&
        Number.isSafeInteger(saved.snapshot.lastSeq) &&
        saved.snapshot.lastSeq >= 0 &&
        Array.isArray(saved.snapshot.innings) &&
        Array.isArray(saved.snapshot.recentBalls)
      ) {
        currentSnapshot = saved.snapshot;
        setMatch(saved.snapshot);
        setLastUpdatedAt(saved.savedAt);
        setUsingSavedSnapshot(true);
        setError(null);
        setLoading(false);
      }
    }

    // --------------------------------------------------
    // Apply buffered consecutive updates
    // --------------------------------------------------

    function drainPendingUpdates() {
      if (!currentSnapshot) return;

      // Remove events already included in the
      // authoritative snapshot.
      for (const seq of pendingUpdates.keys()) {
        if (seq <= currentSnapshot.lastSeq) {
          pendingUpdates.delete(seq);
        }
      }

      let nextSnapshot = currentSnapshot;

      while (true) {
        const nextSeq = nextSnapshot.lastSeq + 1;

        const nextEvent =
          pendingUpdates.get(nextSeq);

        if (!nextEvent) {
          break;
        }

        nextSnapshot = applyMatchUpdate(
          nextSnapshot,
          nextEvent
        );

        pendingUpdates.delete(nextSeq);
      }

      if (nextSnapshot !== currentSnapshot) {
        publishSnapshot(nextSnapshot);
      }
    }

    // --------------------------------------------------
    // Determine whether recovery is needed
    // --------------------------------------------------

    function needsRecovery(): boolean {
      return (
        !currentSnapshot ||
        currentSnapshot.lastSeq < lastSeq
      );
    }

    // --------------------------------------------------
    // Schedule snapshot recovery retry
    // --------------------------------------------------

    function scheduleRefreshRetry() {
      if (
        !active || offline ||
        refreshRetryTimer !== undefined
      ) {
        return;
      }

      refreshRetryTimer = setTimeout(() => {
        refreshRetryTimer = undefined;

        if (needsRecovery()) {
          void refreshSnapshot();
        }
      }, 2000);
    }

    // --------------------------------------------------
    // Recover authoritative state from REST
    // --------------------------------------------------

    async function refreshSnapshot() {
      if (!active || offline || refreshing) {
        return;
      }

      refreshing = true;

      try {
        const snapshot = await fetchMatch(
          matchId,
          controller.signal
        );

        if (!active) return;

        publishSnapshot(snapshot);

        // Apply any newer updates received while
        // the HTTP request was in flight.
        drainPendingUpdates();
      } catch (err: unknown) {
        if (!active) return;

        pendingUpdates.clear();

        setError(
          err instanceof Error
            ? err.message
            : "Failed to synchronize match"
        );
      } finally {
        refreshing = false;

        // Another delivery may have arrived
        // during recovery without a usable delta.
        if (active && needsRecovery()) {
          scheduleRefreshRetry();
        }
      }
    }

    // --------------------------------------------------
    // Process a compact live update
    // --------------------------------------------------

    function processLiveUpdate(
      event: LiveBallEvent
    ) {
      if (
        currentSnapshot &&
        event.seq <= currentSnapshot.lastSeq
      ) {
        return;
      }

      pendingUpdates.set(event.seq, event);

      // Prevent unbounded memory growth if REST
      // recovery remains unavailable.
      if (
        pendingUpdates.size >
        MAX_PENDING_UPDATES
      ) {
        pendingUpdates.clear();

        void refreshSnapshot();
        return;
      }

      try {
        drainPendingUpdates();
      } catch (err: unknown) {
        console.warn(
          "Failed to apply compact update:",
          err
        );

        pendingUpdates.clear();

        void refreshSnapshot();
        return;
      }

      if (needsRecovery()) {
        void refreshSnapshot();
      }
    }

    // --------------------------------------------------
    // Reconnect using exponential backoff
    // --------------------------------------------------

    function scheduleReconnect() {
      if (
        !active || offline ||
        reconnectTimer !== undefined
      ) {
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

    // --------------------------------------------------
    // Establish WebSocket connection
    // --------------------------------------------------

    function connect() {
      if (!active || offline || socket) return;

      const ws = new WebSocket(
        createMatchSocketUrl(matchId, lastSeq)
      );

      socket = ws;
      livePhase = false;
      lastMessageAt = Date.now();
      lastBallAt = lastMessageAt;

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

          if (message.type === "connected") {
            return;
          }

          // Historical replay has completed.
          if (message.type === "replay_complete") {
            if (
              message.matchId !== matchId ||
              message.lastSeq !== lastSeq
            ) {
              ws.close(
                4003,
                "Replay sequence mismatch"
              );

              return;
            }

            replayComplete = true;
            livePhase = true;
            lastBallAt = Date.now();
            reconnectAttempts = 0;

            setConnectionStatus("connected");

            if (needsRecovery()) {
              void refreshSnapshot();
            }

            return;
          }

          // Route chat separately from sequenced ball events.
          if (message.type === "chat") {
            if (isChatEvent(message) && message.matchId === matchId) {
              addChatMessage(chatEventToMessage(message));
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

          // Validate delivery identity.
          if (
            ball.matchId !== matchId ||
            typeof seq !== "number" ||
            !Number.isSafeInteger(seq) ||
            seq < 1
          ) {
            ws.close(
              4002,
              "Invalid ball event"
            );

            return;
          }

          // Ignore duplicate deliveries.
          if (seq <= lastSeq) {
            return;
          }

          // Never silently skip deliveries.
          if (seq !== lastSeq + 1) {
            ws.close(4003, "Sequence gap");
            return;
          }

          // Validate compact update metadata.
          if (ball.update !== undefined) {
            if (
              !ball.update ||
              ball.update.id !== matchId ||
              ball.update.lastSeq !== seq ||
              ball.update.cycle !== ball.cycle
            ) {
              ws.close(
                4002,
                "Invalid match update"
              );

              return;
            }
          }

          // Advance the received cursor before
          // processing the displayed state.
          lastSeq = seq;
          lastBallAt = Date.now();

          if (ball.update !== undefined) {
            processLiveUpdate(
              ball as LiveBallEvent
            );
          } else if (
            replayComplete &&
            needsRecovery()
          ) {
            // A live delivery arrived without
            // its compact update.
            void refreshSnapshot();
          }

          // Historical deliveries without updates
          // are synchronized after replay_complete.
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

    // --------------------------------------------------
    // Fetch initial authoritative snapshot
    // --------------------------------------------------

    async function initialize() {
      if (!active || offline || initializing || authoritative) return;
      initializing = true;

      try {
        const snapshot = await fetchMatch(
          matchId,
          controller.signal
        );

        if (!active) return;

        // Cached data is provisional. Always prefer the fresh server snapshot.
        currentSnapshot = null;
        publishSnapshot(snapshot);
        authoritative = true;

        lastSeq = snapshot.lastSeq;
        initialAttempts = 0;

        setLoading(false);

        connect();
      } catch (err: unknown) {
        if (!active) return;

        await restoreSavedSnapshot();
        if (!active) return;
        if (!currentSnapshot) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load match"
          );
        }

        setLoading(false);
        if (offline) return;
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
      } finally {
        initializing = false;
      }
    }

    function clearRetryTimers() {
      clearTimeout(reconnectTimer);
      clearTimeout(initialRetryTimer);
      clearTimeout(refreshRetryTimer);
      reconnectTimer = initialRetryTimer = refreshRetryTimer = undefined;
    }

    function handleOffline() {
      if (!active) return;
      offline = true;
      clearRetryTimers();
      const staleSocket = socket;
      socket = null;
      staleSocket?.close();
      setConnectionStatus("disconnected");
      if (!currentSnapshot) {
        void restoreSavedSnapshot().then(() => {
          if (!active || !offline || currentSnapshot) return;
          setLoading(false);
          setError("You are offline. No saved scorecard is available yet.");
        });
      }
    }

    function handleOnline() {
      if (!active || !offline) return;
      offline = false;
      clearRetryTimers();
      reconnectAttempts = initialAttempts = 0;
      setConnectionStatus("reconnecting");
      if (authoritative && currentSnapshot) {
        connect();
        if (needsRecovery()) void refreshSnapshot();
      } else {
        if (!currentSnapshot) setLoading(true);
        void initialize();
      }
    }

    // --------------------------------------------------
    // Detect silent WebSocket failures
    // --------------------------------------------------

    const watchdogTimer = setInterval(() => {
      if (!active || offline || !socket) {
        return;
      }

      if (
        socket.readyState !== WebSocket.OPEN &&
        socket.readyState !== WebSocket.CONNECTING
      ) {
        return;
      }

      const inactiveFor =
        Date.now() - (livePhase ? lastBallAt : lastMessageAt);

      if (
        inactiveFor >= INACTIVITY_TIMEOUT_MS
      ) {
        console.warn(
          `WebSocket inactive for ${inactiveFor}ms. Reconnecting...`
        );

        setConnectionStatus("reconnecting");

        const staleSocket = socket;

        socket = null;

        staleSocket.close(
          4004,
          "Connection inactive"
        );

        scheduleReconnect();
      }
    }, WATCHDOG_INTERVAL_MS);

    window.addEventListener("offline", handleOffline);
window.addEventListener("online", handleOnline);

// Start synchronization after the effect has
// registered its lifecycle listeners.
queueMicrotask(() => {
  if (!active) {
    return;
  }

  if (offline) {
    handleOffline();
  } else {
    void restoreSavedSnapshot();
    void initialize();
  }
});

    // --------------------------------------------------
    // Cleanup
    // --------------------------------------------------

    return () => {
      active = false;

      clearInterval(watchdogTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);

      controller.abort();

      pendingUpdates.clear();

      if (reconnectTimer !== undefined) {
        clearTimeout(reconnectTimer);
      }

      if (initialRetryTimer !== undefined) {
        clearTimeout(initialRetryTimer);
      }

      if (refreshRetryTimer !== undefined) {
        clearTimeout(refreshRetryTimer);
      }

      if (socket) {
        socket.close();
      }
    };
  }, [matchId, addChatMessage]);

  return {
    match,
    loading,
    error,
    connectionStatus,
    lastUpdatedAt,
    usingSavedSnapshot,
    chatMessages,
    chatLoading,
    chatError,
    addChatMessage,
    retryChat,
  };
}
