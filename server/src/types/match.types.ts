import type {
  Scorecard,
  Innings,
  ChaseStatus,
  MatchResult,
} from "../engine/cricket.types.js";

import type {
  InningsPlayerStats,
} from "../engine/player-stats.types.js";

import type { BallEvent } from "./ball.types.js";

export interface InningsSnapshot {
  innings: Innings;
  battingTeam: string;
  bowlingTeam: string;
  score: Scorecard;
  players: InningsPlayerStats;
  isComplete: boolean;
}

export interface MatchSnapshot {
  id: string;
  teamA: string;
  teamB: string;

  cycle: number;
  lastSeq: number;

  status: "LIVE" | "COMPLETED";
  currentInnings: Innings;

  innings: InningsSnapshot[];

  chase: ChaseStatus | null;
  result: MatchResult | null;

  recentBalls: BallEvent[];
  lastBall: BallEvent | null;
}

export interface MatchSummary {
  id: string;
  teamA: string;
  teamB: string;
  cycle: number;
  lastSeq: number;
  status: "LIVE" | "COMPLETED";
  currentInnings: Innings;
  scores: {
    innings: Innings;
    team: string;
    runs: number;
    wickets: number;
    overs: string;
  }[];
  result: MatchResult | null;
}

