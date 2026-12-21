
import type {
  BallEvent,
  LiveBallEvent,
  MatchSnapshot,
  InningsSnapshot,
} from "../types/match";

// --------------------------------------------------
// Merge authoritative player records
// --------------------------------------------------

function mergePlayers<
  T extends { player: string }
>(
  previous: T[],
  updates: T[]
): T[] {
  const players = new Map(
    previous.map((player) => [
      player.player,
      player,
    ])
  );

  for (const player of updates) {
    players.set(player.player, player);
  }

  return Array.from(players.values());
}

// --------------------------------------------------
// Apply a compact authoritative update
// --------------------------------------------------

export function applyMatchUpdate(
  previous: MatchSnapshot,
  event: LiveBallEvent
): MatchSnapshot {
  const { update, ...delivery } = event;

  const ball: BallEvent = delivery;

  // Validate event identity.
  if (
    previous.id !== event.matchId ||
    update.id !== event.matchId ||
    update.lastSeq !== event.seq ||
    update.cycle !== event.cycle
  ) {
    throw new Error(
      "Invalid match update identity"
    );
  }

  // Ignore already applied deliveries.
  if (event.seq <= previous.lastSeq) {
    return previous;
  }

  // Never apply a delta to a stale snapshot.
  if (event.seq !== previous.lastSeq + 1) {
    throw new Error(
      "Match update sequence gap"
    );
  }

  const newCycle =
    update.cycle !== previous.cycle;

  if (
    newCycle &&
    (
      update.cycle !== previous.cycle + 1 ||
      event.position !== 0
    )
  ) {
    throw new Error(
      "Invalid match cycle transition"
    );
  }

  const innings: InningsSnapshot[] =
    update.innings.map((inningsUpdate) => {
      const oldInnings =
        previous.innings.find(
          (item) =>
            item.innings ===
            inningsUpdate.innings
        );

      if (!oldInnings) {
        throw new Error(
          "Unknown innings in match update"
        );
      }

      return {
        innings: inningsUpdate.innings,

        battingTeam: oldInnings.battingTeam,
        bowlingTeam: oldInnings.bowlingTeam,

        score: inningsUpdate.score,

        isComplete: inningsUpdate.isComplete,

        players: {
          batting: mergePlayers(
            newCycle
              ? []
              : oldInnings.players.batting,

            inningsUpdate.players.batting
          ),

          bowling: mergePlayers(
            newCycle
              ? []
              : oldInnings.players.bowling,

            inningsUpdate.players.bowling
          ),
        },
      };
    });

  const recentBalls = newCycle
    ? [ball]
    : [...previous.recentBalls, ball].slice(-12);

  return {
    ...previous,

    cycle: update.cycle,
    lastSeq: update.lastSeq,

    status: update.status,
    currentInnings: update.currentInnings,

    innings,

    chase: update.chase,
    result: update.result,

    recentBalls,
    lastBall: ball,
  };
}
