
import type {
  MatchSnapshot,
} from "../types/match";

import type {
  PredictionTarget,
} from "../types/prediction";

const MAX_OVERS = 20;

export function getPredictionTarget(
  match: MatchSnapshot
): PredictionTarget | null {
  const lastBall = match.lastBall;

  // The next match cycle has not started yet.
  if (match.status === "COMPLETED") {
    return {
      cycle: match.cycle + 1,
      innings: 1,
      over: 0,
      battingTeam: match.teamA,
    };
  }

  // No delivery has been recorded yet.
  if (!lastBall) {
    return {
      cycle: match.cycle,
      innings: 1,
      over: 0,
      battingTeam: match.teamA,
    };
  }

  const lastInnings = match.innings.find(
    (innings) =>
      innings.innings === lastBall.innings
  );

  // First innings has ended.
  if (
    lastBall.innings === 1 &&
    lastInnings?.isComplete
  ) {
    return {
      cycle: match.cycle,
      innings: 2,
      over: 0,
      battingTeam: match.teamB,
    };
  }

  // Predictions are for the next upcoming over.
  const nextOver = lastBall.over + 1;

  // There is no over after the twentieth over.
  if (nextOver >= MAX_OVERS) {
    return null;
  }

  return {
    cycle: match.cycle,
    innings: lastBall.innings,
    over: nextOver,
    battingTeam:
      lastBall.innings === 1
        ? match.teamA
        : match.teamB,
  };
}

export function getPredictionTargetKey(
  matchId: string,
  target: PredictionTarget
): string {
  return [
    matchId,
    target.cycle,
    target.innings,
    target.over,
  ].join(":");
}
