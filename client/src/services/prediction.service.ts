
import { apiRequest } from "./api";

import type {
  LeaderboardResponse,
} from "../types/prediction";

export function fetchLeaderboard(
  matchId: string,
  signal?: AbortSignal
): Promise<LeaderboardResponse> {
  return apiRequest<LeaderboardResponse>(
    `/matches/${encodeURIComponent(matchId)}/leaderboard`,
    {
      method: "GET",
      cache: "no-store",
      signal,
    }
  );
}
