
import type { BallEvent } from "./ball.types.js";

import type {
  Scorecard,
  Innings,
  ChaseStatus,
  MatchResult,
} from "../engine/cricket.types.js";

import type {
  BattingStats,
  BowlingStats,
} from "../engine/player-stats.types.js";

// --------------------------------------------------
// Changed player statistics
// --------------------------------------------------

export interface PlayerStatsUpdate {
  batting: BattingStats[];
  bowling: BowlingStats[];
}

// --------------------------------------------------
// Compact innings update
// --------------------------------------------------

export interface InningsUpdate {
  innings: Innings;
  score: Scorecard;
  isComplete: boolean;

  players: PlayerStatsUpdate;
}

// --------------------------------------------------
// Compact authoritative match update
// --------------------------------------------------

export interface MatchUpdate {
  id: string;

  cycle: number;
  lastSeq: number;

  status: "LIVE" | "COMPLETED";
  currentInnings: Innings;

  innings: InningsUpdate[];

  chase: ChaseStatus | null;
  result: MatchResult | null;
}

// --------------------------------------------------
// Live WebSocket delivery
// --------------------------------------------------

export interface LiveBallEvent extends BallEvent {
  update: MatchUpdate;
}
