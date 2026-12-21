
import type {
  MatchSnapshot,
} from "../types/match.types.js";

import type {
  MatchUpdate,
  InningsUpdate,
} from "../types/live.types.js";

// --------------------------------------------------
// Identify new or changed player records
// --------------------------------------------------

function getChangedPlayers<
  T extends { player: string }
>(
  previous: T[],
  current: T[]
): T[] {
  const previousByPlayer = new Map(
    previous.map((player) => [
      player.player,
      player,
    ])
  );

  return current.filter((player) => {
    const oldPlayer =
      previousByPlayer.get(player.player);

    if (!oldPlayer) {
      return true;
    }

    return (
      JSON.stringify(oldPlayer) !==
      JSON.stringify(player)
    );
  });
}

// --------------------------------------------------
// Build a compact authoritative match update
// --------------------------------------------------

export function buildMatchUpdate(
  previous: MatchSnapshot | null,
  current: MatchSnapshot
): MatchUpdate {
  const sameCycle =
    previous !== null &&
    previous.id === current.id &&
    previous.cycle === current.cycle;

  const innings: InningsUpdate[] =
    current.innings.map((currentInnings) => {
      const previousInnings = sameCycle
        ? previous.innings.find(
            (item) =>
              item.innings ===
              currentInnings.innings
          )
        : undefined;

      return {
        innings: currentInnings.innings,
        score: currentInnings.score,
        isComplete: currentInnings.isComplete,

        players: {
          batting: getChangedPlayers(
            previousInnings?.players.batting ?? [],
            currentInnings.players.batting
          ),

          bowling: getChangedPlayers(
            previousInnings?.players.bowling ?? [],
            currentInnings.players.bowling
          ),
        },
      };
    });

  return {
    id: current.id,
    cycle: current.cycle,
    lastSeq: current.lastSeq,

    status: current.status,
    currentInnings: current.currentInnings,

    innings,

    chase: current.chase,
    result: current.result,
  };
}
