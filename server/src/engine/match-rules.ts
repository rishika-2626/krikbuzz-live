import type {
  Scorecard,
  InningsEndReason,
  ChaseStatus,
  MatchResult,
} from "./cricket.types.js";

export const MAX_OVERS = 20;
export const BALLS_PER_OVER = 6;
export const MAX_LEGAL_BALLS = MAX_OVERS * BALLS_PER_OVER;
export const MAX_WICKETS = 10;

export function getTarget(firstInningsRuns: number): number {
  return firstInningsRuns + 1;
}

export function getInningsEndReason(
  score: Scorecard,
  target?: number
): InningsEndReason | null {
  if (target !== undefined && score.runs >= target) {
    return "TARGET_REACHED";
  }

  if (score.wickets >= MAX_WICKETS) {
    return "ALL_OUT";
  }

  if (score.legalBalls >= MAX_LEGAL_BALLS) {
    return "OVERS_COMPLETED";
  }

  return null;
}

export function isInningsComplete(
  score: Scorecard,
  target?: number
): boolean {
  return getInningsEndReason(score, target) !== null;
}

export function getChaseStatus(
  score: Scorecard,
  target: number
): ChaseStatus {
  const runsRequired = Math.max(0, target - score.runs);

  const ballsRemaining = Math.max(
    0,
    MAX_LEGAL_BALLS - score.legalBalls
  );

  let requiredRunRate: number | null;

  if (runsRequired === 0) {
    requiredRunRate = 0;
  } else if (
    ballsRemaining === 0 ||
    score.wickets >= MAX_WICKETS
  ) {
    requiredRunRate = null;
  } else {
    requiredRunRate = Number(
      ((runsRequired * 6) / ballsRemaining).toFixed(2)
    );
  }

  return {
    target,
    runsRequired,
    ballsRemaining,
    requiredRunRate,
  };
}

export function getMatchResult(
  firstBattingTeam: string,
  secondBattingTeam: string,
  firstInnings: Scorecard,
  secondInnings: Scorecard
): MatchResult | null {
  if (!isInningsComplete(firstInnings)) {
    return null;
  }

  const target = getTarget(firstInnings.runs);

  if (!isInningsComplete(secondInnings, target)) {
    return null;
  }

  if (secondInnings.runs >= target) {
    return {
      type: "WIN_BY_WICKETS",
      winner: secondBattingTeam,
      margin: MAX_WICKETS - secondInnings.wickets,
    };
  }

  if (secondInnings.runs === firstInnings.runs) {
    return {
      type: "TIE",
    };
  }

  return {
    type: "WIN_BY_RUNS",
    winner: firstBattingTeam,
    margin: firstInnings.runs - secondInnings.runs,
  };
}