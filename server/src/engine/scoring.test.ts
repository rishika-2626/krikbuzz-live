import { describe, expect, it } from "vitest";

import type { Delivery } from "./cricket.types.js";

import {
  isLegalDelivery,
  formatOvers,
  calculateRunRate,
  createEmptyScorecard,
  applyDelivery,
  calculateScore,
} from "./scoring.js";

function makeDelivery(
  overrides: Partial<Delivery> = {}
): Delivery {
  return {
    innings: 1,
    striker: "Batter A",
    bowler: "Bowler A",
    batRuns: 0,
    extraRuns: 0,
    extraType: null,
    wicketType: null,
    playerOut: null,
    ...overrides,
  };
}

describe("isLegalDelivery", () => {
  it("counts normal deliveries as legal", () => {
    expect(isLegalDelivery(makeDelivery())).toBe(true);
  });

  it("does not count wides as legal", () => {
    const ball = makeDelivery({
      extraType: "WIDE",
      extraRuns: 1,
    });

    expect(isLegalDelivery(ball)).toBe(false);
  });

  it("does not count no-balls as legal", () => {
    const ball = makeDelivery({
      extraType: "NO_BALL",
      extraRuns: 1,
    });

    expect(isLegalDelivery(ball)).toBe(false);
  });

  it("counts byes as legal", () => {
    const ball = makeDelivery({
      extraType: "BYE",
      extraRuns: 2,
    });

    expect(isLegalDelivery(ball)).toBe(true);
  });

  it("counts leg-byes as legal", () => {
    const ball = makeDelivery({
      extraType: "LEG_BYE",
      extraRuns: 1,
    });

    expect(isLegalDelivery(ball)).toBe(true);
  });
});

describe("formatOvers", () => {
  it.each([
    [0, "0.0"],
    [5, "0.5"],
    [6, "1.0"],
    [7, "1.1"],
    [17, "2.5"],
    [18, "3.0"],
    [120, "20.0"],
  ])("formats %i legal balls as %s", (balls, expected) => {
    expect(formatOvers(balls)).toBe(expected);
  });
});

describe("calculateRunRate", () => {
  it("handles zero legal balls", () => {
    expect(calculateRunRate(0, 0)).toBe(0);
  });

  it("handles extras before the first legal ball", () => {
    expect(calculateRunRate(2, 0)).toBe(0);
  });

  it("calculates the correct run rate", () => {
    expect(calculateRunRate(45, 26)).toBe(10.38);
  });
});

describe("applyDelivery", () => {
  it("handles a dot ball", () => {
    const score = applyDelivery(
      createEmptyScorecard(),
      makeDelivery()
    );

    expect(score.runs).toBe(0);
    expect(score.legalBalls).toBe(1);
    expect(score.totalDeliveries).toBe(1);
  });

  it("handles a boundary", () => {
    const score = applyDelivery(
      createEmptyScorecard(),
      makeDelivery({ batRuns: 4 })
    );

    expect(score.runs).toBe(4);
    expect(score.legalBalls).toBe(1);
  });

  it("adds wide runs without increasing legal balls", () => {
    const score = applyDelivery(
      createEmptyScorecard(),
      makeDelivery({
        extraType: "WIDE",
        extraRuns: 1,
      })
    );

    expect(score.runs).toBe(1);
    expect(score.extras).toBe(1);
    expect(score.legalBalls).toBe(0);
    expect(score.totalDeliveries).toBe(1);
  });

  it("handles a no-ball hit for four", () => {
    const score = applyDelivery(
      createEmptyScorecard(),
      makeDelivery({
        extraType: "NO_BALL",
        extraRuns: 1,
        batRuns: 4,
      })
    );

    expect(score.runs).toBe(5);
    expect(score.extras).toBe(1);
    expect(score.legalBalls).toBe(0);
  });

  it("handles a legal run-out", () => {
    const score = applyDelivery(
      createEmptyScorecard(),
      makeDelivery({
        wicketType: "RUN_OUT",
        playerOut: "Batter A",
      })
    );

    expect(score.wickets).toBe(1);
    expect(score.legalBalls).toBe(1);
  });

  it("handles a run-out on a wide", () => {
    const score = applyDelivery(
      createEmptyScorecard(),
      makeDelivery({
        extraType: "WIDE",
        extraRuns: 1,
        wicketType: "RUN_OUT",
        playerOut: "Batter A",
      })
    );

    expect(score.runs).toBe(1);
    expect(score.wickets).toBe(1);
    expect(score.legalBalls).toBe(0);
  });

  it("does not mutate the original scorecard", () => {
    const original = createEmptyScorecard();

    const updated = applyDelivery(
      original,
      makeDelivery({ batRuns: 6 })
    );

    expect(original.runs).toBe(0);
    expect(original.legalBalls).toBe(0);
    expect(updated.runs).toBe(6);
    expect(updated).not.toBe(original);
  });
});

describe("calculateScore", () => {
  it("returns an empty scorecard for no deliveries", () => {
    expect(calculateScore([])).toEqual(
      createEmptyScorecard()
    );
  });

  it("reconstructs a scorecard from multiple deliveries", () => {
    const deliveries = [
      makeDelivery({ batRuns: 4 }),

      makeDelivery({
        extraType: "WIDE",
        extraRuns: 1,
      }),

      makeDelivery({ batRuns: 1 }),

      makeDelivery({
        extraType: "NO_BALL",
        extraRuns: 1,
      }),

      makeDelivery({ batRuns: 6 }),

      makeDelivery({
        wicketType: "BOWLED",
        playerOut: "Batter A",
      }),
    ];

    expect(calculateScore(deliveries)).toEqual({
      runs: 13,
      wickets: 1,
      legalBalls: 4,
      totalDeliveries: 6,
      extras: 2,
      overs: "0.4",
      runRate: 19.5,
    });
  });

  it("completes an over after six legal deliveries", () => {
    const deliveries = [
      ...Array.from({ length: 6 }, () => makeDelivery()),

      makeDelivery({
        extraType: "WIDE",
        extraRuns: 1,
      }),
    ];

    const score = calculateScore(deliveries);

    expect(score.legalBalls).toBe(6);
    expect(score.totalDeliveries).toBe(7);
    expect(score.overs).toBe("1.0");
  });
});