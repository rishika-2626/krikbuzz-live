import type {
  Innings,
} from "../engine/cricket.types.js";

export type InningsSummarySource =
  | "AI"
  | "FALLBACK";

export type InningsHighlights = [
  string,
  string,
  string,
];

export interface InningsSummary {
  matchId: string;
  cycle: number;
  innings: Innings;
  battingTeam: string;
  source: InningsSummarySource;
  highlights: InningsHighlights;
}

export interface InningsSummaryResponse {
  summary: InningsSummary;
}