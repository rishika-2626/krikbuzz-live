import type {
  Delivery,
  Innings,
  ScriptedDelivery,
} from "./cricket.types.js";

import type { Team } from "./teams.js";

import { TEAM_A, TEAM_B } from "./teams.js";
import { createRandom } from "./random.js";
import { validateDelivery } from "./delivery-validator.js";

import {
  applyDelivery,
  createEmptyScorecard,
  isLegalDelivery,
} from "./scoring.js";

import {
  isInningsComplete,
  getTarget,
  getMatchResult,
} from "./match-rules.js";

function generateDelivery(
  innings: Innings,
  striker: string,
  bowler: string,
  isFreeHit: boolean,
  random: () => number
): Delivery {
  const delivery: Delivery = {
    innings,
    striker,
    bowler,
    batRuns: 0,
    extraRuns: 0,
    extraType: null,
    wicketType: null,
    playerOut: null,
  };

  const roll = random();

  if (roll < 0.025) {
    delivery.extraType = "WIDE";
    delivery.extraRuns = 1;
  } else if (roll < 0.04) {
    delivery.extraType = "NO_BALL";
    delivery.extraRuns = 1;
    delivery.batRuns = random() < 0.5 ? 0 : 4;
  } else if (roll < 0.055) {
    delivery.extraType = "BYE";
    delivery.extraRuns = 1;
  } else if (roll < 0.07) {
    delivery.extraType = "LEG_BYE";
    delivery.extraRuns = 1;
  } else if (roll < 0.11 && !isFreeHit) {
    const wicketTypes = [
      "BOWLED",
      "CAUGHT",
      "LBW",
      "RUN_OUT",
      "STUMPED",
    ] as const;

    delivery.wicketType =
      wicketTypes[Math.floor(random() * wicketTypes.length)];

    delivery.playerOut = striker;
  } else {
    const runRoll = random();

    if (runRoll < 0.30) {
      delivery.batRuns = 0;
    } else if (runRoll < 0.65) {
      delivery.batRuns = 1;
    } else if (runRoll < 0.77) {
      delivery.batRuns = 2;
    } else if (runRoll < 0.79) {
      delivery.batRuns = 3;
    } else if (runRoll < 0.94) {
      delivery.batRuns = 4;
    } else {
      delivery.batRuns = 6;
    }
  }

  return delivery;
}

function generateInnings(
  innings: Innings,
  battingTeam: Team,
  bowlingTeam: Team,
  random: () => number,
  startPosition: number,
  target?: number
) {
  let score = createEmptyScorecard();

  let striker = battingTeam.players[0];
  let nonStriker = battingTeam.players[1];
  let nextBatterIndex = 2;

  let freeHit = false;

  const deliveries: ScriptedDelivery[] = [];

  while (!isInningsComplete(score, target)) {
    const over = Math.floor(score.legalBalls / 6);
    const ball = score.legalBalls % 6;

    const bowler =
      bowlingTeam.bowlers[
        over % bowlingTeam.bowlers.length
      ];

    const delivery = generateDelivery(
      innings,
      striker,
      bowler,
      freeHit,
      random
    );
    // Stop running runs once the winning run is completed.
// Preserve the full allowance for a winning boundary.
if (target !== undefined) {
  const remaining = target - score.runs;

  if (delivery.extraType === "NO_BALL" &&
      delivery.extraRuns >= remaining) {
    delivery.batRuns = 0;
  } else if (
    delivery.batRuns > 0 &&
    delivery.batRuns !== 4 &&
    delivery.batRuns !== 6
  ) {
    delivery.batRuns = Math.min(
      delivery.batRuns,
      Math.max(0, remaining - delivery.extraRuns)
    );
  }
}

    validateDelivery(delivery, freeHit);

    deliveries.push({
      ...delivery,
      position: startPosition + deliveries.length,
      over,
      ball,
      nonStriker,
      isFreeHit: freeHit,
    });

    const legal = isLegalDelivery(delivery);

    score = applyDelivery(score, delivery);

    // Track free hits.
    if (delivery.extraType === "NO_BALL") {
      freeHit = true;
    } else if (legal) {
      freeHit = false;
    }

    // Stop immediately when the innings finishes.
    if (isInningsComplete(score, target)) {
      break;
    }

    // Replace dismissed striker.
    if (delivery.wicketType !== null) {
      striker = battingTeam.players[nextBatterIndex];
      nextBatterIndex++;
    } else {
      // Penalty extras do not themselves rotate strike.
      const runningRuns =
        delivery.batRuns +
        (delivery.extraType === "BYE" ||
        delivery.extraType === "LEG_BYE"
          ? delivery.extraRuns
          : 0);

      if (runningRuns % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    }

    // Swap strike at the end of an over.
    if (legal && score.legalBalls % 6 === 0) {
      [striker, nonStriker] = [nonStriker, striker];
    }
  }

  return {
    deliveries,
    score,
  };
}

export function generateMatchScript(seed = 42) {
  const random = createRandom(seed);

  const firstInnings = generateInnings(
    1,
    TEAM_A,
    TEAM_B,
    random,
    0
  );

  const target = getTarget(firstInnings.score.runs);

  const secondInnings = generateInnings(
    2,
    TEAM_B,
    TEAM_A,
    random,
    firstInnings.deliveries.length,
    target
  );

  const result = getMatchResult(
    TEAM_A.name,
    TEAM_B.name,
    firstInnings.score,
    secondInnings.score
  );

  return {
    matchId: "demo",
    teamA: TEAM_A.name,
    teamB: TEAM_B.name,
    deliveries: [
      ...firstInnings.deliveries,
      ...secondInnings.deliveries,
    ],
    firstInnings: firstInnings.score,
    secondInnings: secondInnings.score,
    target,
    result,
  };
}