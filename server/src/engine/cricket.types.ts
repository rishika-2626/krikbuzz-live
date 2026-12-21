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

export interface Delivery {
  innings: Innings;
  striker: string;
  bowler: string;

  batRuns: number;
  extraRuns: number;
  extraType: ExtraType | null;

  wicketType: WicketType | null;
  playerOut: string | null;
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

export type InningsEndReason =
  | "OVERS_COMPLETED"
  | "ALL_OUT"
  | "TARGET_REACHED";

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

  
export interface ScriptedDelivery extends Delivery {
  position: number;
  over: number;
  ball: number;
  nonStriker: string;
  isFreeHit: boolean;
}