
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
    setMessages([]);
    setLoading(true);
    setError(null);
  }, [matchId]);

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadHistory() {
      setLoading(true);
      setError(null);

      try {
        const response =
          await fetchChatHistory(
            matchId,
            controller.signal
          );

        if (controller.signal.aborted) {
          return;
        }

        // Merge instead of replacing messages.
        // A WebSocket message may have arrived
        // while the request was in progress.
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
