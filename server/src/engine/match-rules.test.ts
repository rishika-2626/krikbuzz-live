import { describe, expect, it } from "vitest";

import type { Scorecard } from "./cricket.types.js";

import { createEmptyScorecard } from "./scoring.js";

import {
  getTarget,
  getInningsEndReason,
  isInningsComplete,
  getChaseStatus,
  getMatchResult,
} from "./match-rules.js";

function makeScore(
  overrides: Partial<Scorecard> = {}
): Scorecard {
  return {
    ...createEmptyScorecard(),
    ...overrides,
  };
}

describe("getTarget", () => {
  it("sets the target one run above the first innings", () => {
    expect(getTarget(165)).toBe(166);
  });
});

describe("innings completion", () => {
  it("does not end an ongoing innings", () => {
    expect(
      isInningsComplete(
        makeScore({ legalBalls: 119, wickets: 9 })
      )
    ).toBe(false);
  });

  it("ends after 120 legal balls", () => {
    expect(
      getInningsEndReason(
        makeScore({ legalBalls: 120 })
      )
    ).toBe("OVERS_COMPLETED");
  });

  it("ends after ten wickets", () => {
    expect(
      getInningsEndReason(
        makeScore({ wickets: 10 })
      )
    ).toBe("ALL_OUT");
  });

  it("ends when the chasing team reaches the target", () => {
    expect(
      getInningsEndReason(
        makeScore({ runs: 166 }),
        166
      )
    ).toBe("TARGET_REACHED");
  });

  it("prioritizes reaching the target on the final ball", () => {
    expect(
      getInningsEndReason(
        makeScore({ runs: 166, legalBalls: 120 }),
        166
      )
    ).toBe("TARGET_REACHED");
  });

  it("continues when scores are level and balls remain", () => {
    expect(
      isInningsComplete(
        makeScore({ runs: 165, legalBalls: 119 }),
        166
      )
    ).toBe(false);
  });

  it("does not end based on total deliveries alone", () => {
    expect(
      isInningsComplete(
        makeScore({
          legalBalls: 115,
          totalDeliveries: 125,
        })
      )
    ).toBe(false);
  });
});

describe("getChaseStatus", () => {
  it("calculates the correct chase requirements", () => {
    expect(
      getChaseStatus(
        makeScore({ runs: 142, legalBalls: 102 }),
        166
      )
    ).toEqual({
      target: 166,
      runsRequired: 24,
      ballsRemaining: 18,
      requiredRunRate: 8,
    });
  });

  it("does not return negative runs required", () => {
    const chase = getChaseStatus(
      makeScore({ runs: 170 }),
      166
    );

    expect(chase.runsRequired).toBe(0);
    expect(chase.requiredRunRate).toBe(0);
  });

  it("handles an unsuccessful chase with no balls left", () => {
    const chase = getChaseStatus(
      makeScore({ runs: 150, legalBalls: 120 }),
      166
    );

    expect(chase.ballsRemaining).toBe(0);
    expect(chase.requiredRunRate).toBeNull();
  });

  it("handles an all-out chasing team", () => {
    const chase = getChaseStatus(
      makeScore({ runs: 150, wickets: 10 }),
      166
    );

    expect(chase.requiredRunRate).toBeNull();
  });
});

describe("getMatchResult", () => {
  const firstInnings = makeScore({
    runs: 165,
    legalBalls: 120,
    wickets: 7,
  });

  it("returns null during the first innings", () => {
    expect(
      getMatchResult(
        "India",
        "Australia",
        makeScore({ runs: 100, legalBalls: 80 }),
        makeScore()
      )
    ).toBeNull();
  });

  it("returns null during an ongoing chase", () => {
    expect(
      getMatchResult(
        "India",
        "Australia",
        firstInnings,
        makeScore({ runs: 142, legalBalls: 102 })
      )
    ).toBeNull();
  });

  it("calculates a win by wickets", () => {
    expect(
      getMatchResult(
        "India",
        "Australia",
        firstInnings,
        makeScore({
          runs: 166,
          wickets: 4,
          legalBalls: 115,
        })
      )
    ).toEqual({
      type: "WIN_BY_WICKETS",
      winner: "Australia",
      margin: 6,
    });
  });

  it("calculates a win by runs", () => {
    expect(
      getMatchResult(
        "India",
        "Australia",
        firstInnings,
        makeScore({
          runs: 150,
          legalBalls: 120,
        })
      )
    ).toEqual({
      type: "WIN_BY_RUNS",
      winner: "India",
      margin: 15,
    });
  });

  it("handles an unsuccessful all-out chase", () => {
    expect(
      getMatchResult(
        "India",
        "Australia",
        firstInnings,
        makeScore({
          runs: 140,
          wickets: 10,
          legalBalls: 108,
        })
      )
    ).toEqual({
      type: "WIN_BY_RUNS",
      winner: "India",
      margin: 25,
    });
  });

  it("handles a tied match", () => {
    expect(
      getMatchResult(
        "India",
        "Australia",
        firstInnings,
        makeScore({
          runs: 165,
          legalBalls: 120,
        })
      )
    ).toEqual({
      type: "TIE",
    });
  });
});