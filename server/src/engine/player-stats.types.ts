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

export interface InningsPlayerStats {
  batting: BattingStats[];
  bowling: BowlingStats[];
}