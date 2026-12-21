import { describe, expect, it } from "vitest";
import { calculatePlayerStats } from "./player-stats.js";
import type { Delivery } from "./cricket.types.js";

type PlayerDelivery = Delivery & {
  nonStriker: string;
};

function delivery(
  overrides: Partial<PlayerDelivery> = {}
): PlayerDelivery {
  return {
    innings: 1,
    striker: "Arjun Sharma",
    nonStriker: "Rohan Mehta",
    bowler: "Ravi Kumar",
    batRuns: 0,
    extraRuns: 0,
    extraType: null,
    wicketType: null,
    playerOut: null,
    ...overrides,
  };
}


describe("Batting statistics", () => {
  it("returns empty statistics for an empty innings", () => {
    expect(calculatePlayerStats([])).toEqual({
      batting: [],
      bowling: [],
    });
  });

  it("calculates runs, balls, boundaries and strike rate", () => {
    const result = calculatePlayerStats([
      delivery({ batRuns: 4 }),
      delivery({ batRuns: 6 }),
      delivery({ batRuns: 1 }),
      delivery({ batRuns: 0 }),
    ]);

    expect(result.batting[0]).toMatchObject({
      player: "Arjun Sharma",
      runs: 11,
      balls: 4,
      fours: 1,
      sixes: 1,
      strikeRate: 275,
      isOut: false,
    });
  });

  it("includes the non-striker", () => {
    const result = calculatePlayerStats([delivery()]);

    expect(result.batting[1]).toMatchObject({
      player: "Rohan Mehta",
      runs: 0,
      balls: 0,
      strikeRate: 0,
    });
  });

  it("does not count wides as balls faced", () => {
    const result = calculatePlayerStats([
      delivery({
        extraType: "WIDE",
        extraRuns: 1,
      }),
    ]);

    expect(result.batting[0].balls).toBe(0);
    expect(result.batting[0].runs).toBe(0);
  });

  it("credits bat runs from a no-ball", () => {
    const result = calculatePlayerStats([
      delivery({
        extraType: "NO_BALL",
        extraRuns: 1,
        batRuns: 4,
      }),
    ]);

    expect(result.batting[0]).toMatchObject({
      runs: 4,
      balls: 1,
      fours: 1,
      strikeRate: 400,
    });
  });

  it("does not credit byes or leg byes to the batter", () => {
    const result = calculatePlayerStats([
      delivery({ extraType: "BYE", extraRuns: 2 }),
      delivery({ extraType: "LEG_BYE", extraRuns: 1 }),
    ]);

    expect(result.batting[0]).toMatchObject({
      runs: 0,
      balls: 2,
    });
  });

  it("tracks multiple batters independently", () => {
    const result = calculatePlayerStats([
      delivery({ batRuns: 1 }),
      delivery({
        striker: "Rohan Mehta",
        nonStriker: "Arjun Sharma",
        batRuns: 4,
      }),
    ]);

    expect(result.batting[0].runs).toBe(1);
    expect(result.batting[1].runs).toBe(4);
  });
});


describe("Bowling statistics", () => {
  it("calculates legal balls, overs and economy", () => {
    const result = calculatePlayerStats([
      delivery({ batRuns: 4 }),
      delivery({ batRuns: 1 }),
      delivery(),
    ]);

    expect(result.bowling[0]).toMatchObject({
      legalBalls: 3,
      overs: "0.3",
      runsConceded: 5,
      economy: 10,
    });
  });

  it("charges wides and no-balls to the bowler", () => {
    const result = calculatePlayerStats([
      delivery({ extraType: "WIDE", extraRuns: 1 }),
      delivery({
        extraType: "NO_BALL",
        extraRuns: 1,
        batRuns: 4,
      }),
    ]);

    expect(result.bowling[0]).toMatchObject({
      legalBalls: 0,
      runsConceded: 6,
      wides: 1,
      noBalls: 1,
    });
  });

  it("does not charge byes and leg byes to the bowler", () => {
    const result = calculatePlayerStats([
      delivery({ extraType: "BYE", extraRuns: 2 }),
      delivery({ extraType: "LEG_BYE", extraRuns: 1 }),
    ]);

    expect(result.bowling[0]).toMatchObject({
      legalBalls: 2,
      runsConceded: 0,
      economy: 0,
    });
  });

  it("tracks different bowlers independently", () => {
    const result = calculatePlayerStats([
      ...Array.from({ length: 6 }, () => delivery()),
      delivery({
        bowler: "Vijay Anand",
        batRuns: 4,
      }),
    ]);

    expect(result.bowling[0]).toMatchObject({
      legalBalls: 6,
      overs: "1.0",
      runsConceded: 0,
    });

    expect(result.bowling[1]).toMatchObject({
      legalBalls: 1,
      overs: "0.1",
      runsConceded: 4,
    });
  });
});

describe("Wicket statistics", () => {
  it("credits a bowled dismissal to the bowler", () => {
    const result = calculatePlayerStats([
      delivery({
        wicketType: "BOWLED",
        playerOut: "Arjun Sharma",
      }),
    ]);

    expect(result.batting[0]).toMatchObject({
      isOut: true,
      dismissal: "BOWLED",
    });

    expect(result.bowling[0].wickets).toBe(1);
  });

  it("does not credit a run-out to the bowler", () => {
    const result = calculatePlayerStats([
      delivery({
        wicketType: "RUN_OUT",
        playerOut: "Arjun Sharma",
      }),
    ]);

    expect(result.batting[0].isOut).toBe(true);
    expect(result.bowling[0].wickets).toBe(0);
  });

  it("handles a non-striker run-out", () => {
    const result = calculatePlayerStats([
      delivery({
        wicketType: "RUN_OUT",
        playerOut: "Rohan Mehta",
      }),
    ]);

    expect(result.batting[0].isOut).toBe(false);
    expect(result.batting[1].isOut).toBe(true);
    expect(result.bowling[0].wickets).toBe(0);
  });
});

describe("Maiden overs", () => {
  it("counts six dot balls as a maiden", () => {
    const result = calculatePlayerStats(
      Array.from({ length: 6 }, () => delivery())
    );

    expect(result.bowling[0]).toMatchObject({
      maidens: 1,
      overs: "1.0",
      economy: 0,
    });
  });

  it("does not count an incomplete over as a maiden", () => {
    const result = calculatePlayerStats(
      Array.from({ length: 5 }, () => delivery())
    );

    expect(result.bowling[0].maidens).toBe(0);
  });

  it("does not count an over containing a wide as a maiden", () => {
    const result = calculatePlayerStats([
      delivery({ extraType: "WIDE", extraRuns: 1 }),
      ...Array.from({ length: 6 }, () => delivery()),
    ]);

    expect(result.bowling[0]).toMatchObject({
      maidens: 0,
      legalBalls: 6,
      runsConceded: 1,
    });
  });

  it("allows a maiden containing byes", () => {
    const result = calculatePlayerStats([
      delivery({ extraType: "BYE", extraRuns: 1 }),
      ...Array.from({ length: 5 }, () => delivery()),
    ]);

    expect(result.bowling[0].maidens).toBe(1);
  });

  it("counts multiple maiden overs", () => {
    const result = calculatePlayerStats(
      Array.from({ length: 12 }, () => delivery())
    );

    expect(result.bowling[0]).toMatchObject({
      maidens: 2,
      overs: "2.0",
    });
  });
});