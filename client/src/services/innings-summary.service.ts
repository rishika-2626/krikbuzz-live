import { apiRequest } from "./api";

import type { Innings } from "../types/match";

import type {
  InningsSummaryResponse,
} from "../types/innings-summary";

export function fetchInningsSummary(
  matchId: string,
  cycle: number,
  innings: Innings,
  signal?: AbortSignal
): Promise<InningsSummaryResponse> {
  return apiRequest<InningsSummaryResponse>(
    `/matches/${encodeURIComponent(matchId)}` +
      `/innings/${innings}/summary?cycle=${cycle}`,
    {
      method: "GET",
      signal,
    }
  );
}