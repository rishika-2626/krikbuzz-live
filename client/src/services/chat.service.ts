import { apiRequest } from "./api";

import type {
  ChatHistoryResponse,
} from "../types/chat";

export function fetchChatHistory(
  matchId: string,
  signal?: AbortSignal
): Promise<ChatHistoryResponse> {
  return apiRequest<ChatHistoryResponse>(
    `/matches/${encodeURIComponent(matchId)}/chat`,
    {
      method: "GET",
      cache: "no-store",
      signal,
    }
  );
}