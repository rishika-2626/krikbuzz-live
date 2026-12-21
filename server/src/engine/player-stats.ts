import type { Delivery } from "./cricket.types.js";
import type {
  BattingStats,
  BowlingStats,
  InningsPlayerStats,
} from "./player-stats.types.js";

import {
  isLegalDelivery,
  formatOvers,
} from "./scoring.js";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function createBattingStats(player: string): BattingStats {
  return {
    player,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
    isOut: false,
    dismissal: null,
  };
}

function createBowlingStats(player: string): BowlingStats {
  return {
    player,
    legalBalls: 0,
    overs: "0.0",
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
    economy: 0,
    wides: 0,
    noBalls: 0,
  };
}

export function calculatePlayerStats(
  deliveries: readonly (Delivery & {
    nonStriker: string;
  })[]
): InningsPlayerStats {
  const batting = new Map<string, BattingStats>();
  const bowling = new Map<string, BowlingStats>();

  let overLegalBalls = 0;
  let overRunsConceded = 0;

  function getBatter(player: string): BattingStats {
    if (!batting.has(player)) {
      batting.set(player, createBattingStats(player));
    }

    return batting.get(player)!;
  }

  function getBowler(player: string): BowlingStats {
    if (!bowling.has(player)) {
      bowling.set(player, createBowlingStats(player));
    }

    return bowling.get(player)!;
  }

  for (const delivery of deliveries) {
    const batter = getBatter(delivery.striker);
    const bowler = getBowler(delivery.bowler);

    // Include the non-striker in the scorecard.
    getBatter(delivery.nonStriker);

    // Batting statistics
    batter.runs += delivery.batRuns;

    if (delivery.extraType !== "WIDE") {
      batter.balls++;
    }

    if (delivery.batRuns === 4) {
      batter.fours++;
    }

    if (delivery.batRuns === 6) {
      batter.sixes++;
    }

    // Bowling statistics
    let conceded = delivery.batRuns;

    if (
      delivery.extraType === "WIDE" ||
      delivery.extraType === "NO_BALL"
    ) {
      conceded += delivery.extraRuns;
    }

    bowler.runsConceded += conceded;
    overRunsConceded += conceded;

    if (delivery.extraType === "WIDE") {
      bowler.wides++;
    }

    if (delivery.extraType === "NO_BALL") {
      bowler.noBalls++;
    }

    // Wicket statistics
    if (delivery.wicketType && delivery.playerOut) {
      const dismissed = getBatter(delivery.playerOut);

      dismissed.isOut = true;
      dismissed.dismissal = delivery.wicketType;

      if (delivery.wicketType !== "RUN_OUT") {
        bowler.wickets++;
      }
    }

    // Legal deliveries and maidens
    if (isLegalDelivery(delivery)) {
      bowler.legalBalls++;
      overLegalBalls++;

      if (overLegalBalls === 6) {
        if (overRunsConceded === 0) {
          bowler.maidens++;
        }

        overLegalBalls = 0;
        overRunsConceded = 0;
      }
    }
  }

  // Calculate derived batting statistics
  for (const batter of batting.values()) {
    batter.strikeRate =
      batter.balls === 0
        ? 0
        : round2((batter.runs / batter.balls) * 100);
  }

  // Calculate derived bowling statistics
  for (const bowler of bowling.values()) {
    bowler.overs = formatOvers(bowler.legalBalls);

    bowler.economy =
      bowler.legalBalls === 0
        ? 0
        : round2(
            (bowler.runsConceded * 6) / bowler.legalBalls
          );
  }

  return {
    batting: [...batting.values()],
    bowling: [...bowling.values()],
  };
}