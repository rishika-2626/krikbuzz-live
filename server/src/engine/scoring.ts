import type { Delivery, Scorecard } from "./cricket.types.js";

export function isLegalDelivery(delivery: Delivery): boolean {
  return (
    delivery.extraType !== "WIDE" &&
    delivery.extraType !== "NO_BALL"
  );
}

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;

  return `${completedOvers}.${remainingBalls}`;
}

export function calculateRunRate(
  runs: number,
  legalBalls: number
): number {
  if (legalBalls === 0) return 0;

  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function createEmptyScorecard(): Scorecard {
  return {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    totalDeliveries: 0,
    extras: 0,
    overs: "0.0",
    runRate: 0,
  };
}

export function applyDelivery(
  score: Scorecard,
  delivery: Delivery
): Scorecard {
  const runs =
    score.runs + delivery.batRuns + delivery.extraRuns;

  const wickets =
    score.wickets + (delivery.wicketType !== null ? 1 : 0);

  const legalBalls =
    score.legalBalls + (isLegalDelivery(delivery) ? 1 : 0);

  return {
    runs,
    wickets,
    legalBalls,
    totalDeliveries: score.totalDeliveries + 1,
    extras: score.extras + delivery.extraRuns,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
  };
}

export function calculateScore(
  deliveries: readonly Delivery[]
): Scorecard {
  return deliveries.reduce(
    applyDelivery,
    createEmptyScorecard()
  );
}