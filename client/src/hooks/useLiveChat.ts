import {
  useState,
  useEffect,
  useCallback,
} from "react";

import type {
  ChatMessage,
} from "../types/chat";

import {
  fetchChatHistory,
} from "../services/chat.service";

import {
  mergeChatMessages,
} from "../utils/chat";

export function useLiveChat(
  matchId: string,
  connectionStatus: string
) {
  const [messages, setMessages] =
    useState<ChatMessage[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [retryCount, setRetryCount] =
    useState(0);

  const [previousRequest, setPreviousRequest] =
    useState({
      matchId,
      connectionStatus,
      retryCount,
    });

  // Reset state when the history request changes.
  // Preserve existing messages during reconnection.
  if (
    previousRequest.matchId !== matchId ||
    previousRequest.connectionStatus !== connectionStatus ||
    previousRequest.retryCount !== retryCount
  ) {
    setPreviousRequest({
      matchId,
      connectionStatus,
      retryCount,
    });

    if (previousRequest.matchId !== matchId) {
      setMessages([]);
    }

    setLoading(true);
    setError(null);
  }

  const addMessage = useCallback(
    (message: ChatMessage) => {
      if (message.matchId !== matchId) {
        return;
      }

      setMessages((existing) =>
        mergeChatMessages(
          existing,
          [message]
        )
      );
    },
    [matchId]
  );

  const retry = useCallback(() => {
    setRetryCount((count) => count + 1);
  }, []);

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadHistory() {
      try {
        const response =
          await fetchChatHistory(
            matchId,
            controller.signal
          );

        if (controller.signal.aborted) {
          return;
        }

        // Preserve messages received through
        // WebSocket while loading history.
        setMessages((existing) =>
          mergeChatMessages(
            existing,
            response.messages
          )
        );
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Unable to load chat history."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadHistory();

    return () => {
      controller.abort();
    };
  }, [
    matchId,
    connectionStatus,
    retryCount,
  ]);

  return {
    messages,
    loading,
    error,
    addMessage,
    retry,
  };
}