import type { Innings } from "./match";

export interface InningsSummary {
  matchId: string;
  cycle: number;
  innings: Innings;
  battingTeam: string;
  source: "AI" | "FALLBACK";
  highlights: [string, string, string];
}

export interface InningsSummaryResponse {
  summary: InningsSummary;
}