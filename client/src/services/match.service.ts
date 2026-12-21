import { apiRequest } from "./api";

import type {
  MatchSnapshot,
  MatchSummary,
  BallEvent,
} from "../types/match";

export function fetchMatches(signal?: AbortSignal) {
  return apiRequest<{ matches: MatchSummary[] }>(
    "/matches",
    { signal }
  );
}

export function fetchMatch(
  matchId: string,
  signal?: AbortSignal
) {
  return apiRequest<MatchSnapshot>(
    `/matches/${encodeURIComponent(matchId)}`,
    { signal }
  );
}

export function fetchMissedBalls(
  matchId: string,
  since: number,
  signal?: AbortSignal
) {
  return apiRequest<{ balls: BallEvent[] }>(
    `/matches/${encodeURIComponent(matchId)}/balls?since=${since}`,
    { signal }
  );
}