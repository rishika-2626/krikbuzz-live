export type Innings = 1 | 2;

export type ExtraType =
  | "WIDE"
  | "NO_BALL"
  | "BYE"
  | "LEG_BYE";

export type WicketType =
  | "BOWLED"
  | "CAUGHT"
  | "LBW"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET";

export interface BallEvent {
  type: "ball";
  matchId: string;
  seq: number;
  cycle: number;
  position: number;
  innings: Innings;
  over: number;
  ball: number;
  striker: string;
  nonStriker: string;
  bowler: string;
  batRuns: number;
  extraRuns: number;
  extraType: ExtraType | null;
  wicketType: WicketType | null;
  playerOut: string | null;
  isFreeHit: boolean;
  commentary: string | null;
  createdAt: string;
}

export interface Scorecard {
  runs: number;
  wickets: number;
  legalBalls: number;
  totalDeliveries: number;
  extras: number;
  overs: string;
  runRate: number;
}

export interface BattingStats {
  player: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
}

export interface BowlingStats {
  player: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
}

export interface InningsSnapshot {
  innings: Innings;
  battingTeam: string;
  bowlingTeam: string;
  score: Scorecard;
  players: {
    batting: BattingStats[];
    bowling: BowlingStats[];
  };
  isComplete: boolean;
}

export interface ChaseStatus {
  target: number;
  runsRequired: number;
  ballsRemaining: number;
  requiredRunRate: number | null;
}

export type MatchResult =
  | {
      type: "WIN_BY_RUNS";
      winner: string;
      margin: number;
    }
  | {
      type: "WIN_BY_WICKETS";
      winner: string;
      margin: number;
    }
  | {
      type: "TIE";
    };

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


export interface PlayerStatsUpdate {
  batting: BattingStats[];
  bowling: BowlingStats[];
}

export interface InningsUpdate {
  innings: Innings;
  score: Scorecard;
  isComplete: boolean;
  players: PlayerStatsUpdate;
}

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

export interface LiveBallEvent extends BallEvent {
  update: MatchUpdate;
}
