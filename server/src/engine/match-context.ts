
import type {
  MatchSnapshot,
} from "../types/match.types.js";

interface PlayerMetric {
  player: string;
  team: string;
  value: number;
}

function getLeaders(
  entries: PlayerMetric[]
): PlayerMetric[] {
  if (entries.length === 0) {
    return [];
  }

  const highest = Math.max(
    ...entries.map((entry) => entry.value)
  );

  if (highest === 0) {
    return [];
  }

  return entries.filter(
    (entry) => entry.value === highest
  );
}

export function buildMatchContext(
  snapshot: MatchSnapshot
) {
  const batting = snapshot.innings.flatMap(
    (innings) =>
      innings.players.batting.map((player) => ({
        ...player,
        team: innings.battingTeam,
      }))
  );

  const bowling = snapshot.innings.flatMap(
    (innings) =>
      innings.players.bowling.map((player) => ({
        ...player,
        team: innings.bowlingTeam,
      }))
  );

  const topScorers = getLeaders(
    batting.map((player) => ({
      player: player.player,
      team: player.team,
      value: player.runs,
    }))
  );

  const topWicketTakers = getLeaders(
    bowling.map((player) => ({
      player: player.player,
      team: player.team,
      value: player.wickets,
    }))
  );

  const mostFours = getLeaders(
    batting.map((player) => ({
      player: player.player,
      team: player.team,
      value: player.fours,
    }))
  );

  const mostSixes = getLeaders(
    batting.map((player) => ({
      player: player.player,
      team: player.team,
      value: player.sixes,
    }))
  );

  return {
    match: {
      id: snapshot.id,
      format: "T20",
      simulated: true,
      teamA: snapshot.teamA,
      teamB: snapshot.teamB,
      cycle: snapshot.cycle,
      asOfSequence: snapshot.lastSeq,
      status: snapshot.status,
      currentInnings: snapshot.currentInnings,
    },

    innings: snapshot.innings.map((innings) => ({
      innings: innings.innings,
      battingTeam: innings.battingTeam,
      bowlingTeam: innings.bowlingTeam,
      isComplete: innings.isComplete,
      ...innings.score,
    })),

    batting,

    bowling,

    leaders: {
      topScorers,
      topWicketTakers,
      mostFours,
      mostSixes,
    },

    chase: snapshot.chase,

    result: snapshot.result,

    recentDeliveries: snapshot.recentBalls.map(
      (ball) => ({
        seq: ball.seq,
        innings: ball.innings,
        overIndex: ball.over,
        ballIndex: ball.ball,
        striker: ball.striker,
        nonStriker: ball.nonStriker,
        bowler: ball.bowler,
        batRuns: ball.batRuns,
        extraRuns: ball.extraRuns,
        extraType: ball.extraType,
        wicketType: ball.wicketType,
        playerOut: ball.playerOut,
        isFreeHit: ball.isFreeHit,
      })
    ),

    lastDelivery: snapshot.lastBall
      ? {
          seq: snapshot.lastBall.seq,
          innings: snapshot.lastBall.innings,
          striker: snapshot.lastBall.striker,
          bowler: snapshot.lastBall.bowler,
          batRuns: snapshot.lastBall.batRuns,
          extraRuns: snapshot.lastBall.extraRuns,
          extraType: snapshot.lastBall.extraType,
          wicketType: snapshot.lastBall.wicketType,
          playerOut: snapshot.lastBall.playerOut,
          isFreeHit: snapshot.lastBall.isFreeHit,
        }
      : null,
  };
}

export type MatchContext = ReturnType<
  typeof buildMatchContext
>;
