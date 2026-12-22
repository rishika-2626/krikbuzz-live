
import type {
  MatchSnapshot,
} from "../types/match";

export function getLeaderboardRefreshKey(
  match: MatchSnapshot
): string {
  const inningsProgress = match.innings
    .map((innings) => {
      const completedOvers = Math.floor(
        innings.score.legalBalls / 6
      );

      return [
        innings.innings,
        completedOvers,
        innings.isComplete ? 1 : 0,
      ].join(":");
    })
    .join("|");

  return [
    match.id,
    match.cycle,
    match.status,
    inningsProgress,
  ].join("/");
}
