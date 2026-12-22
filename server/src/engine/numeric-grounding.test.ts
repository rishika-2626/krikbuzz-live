
import { describe, it, expect } from "vitest";

import {
  getSupportedNumbers,
  findUnsupportedNumbers,
  isNumericallyGrounded,
} from "./numeric-grounding.js";

import type { MatchContext } from "./match-context.js";

// Minimal fixture containing only the fields
// consumed by the numerical grounding validator.
const context = {
  match: {
    cycle: 987654,
    asOfSequence: 876543,
  },

  innings: [
    {
      innings: 1,
      runs: 210,
      wickets: 1,
      overs: "20.0",
      runRate: 10.5,
    },
    {
      innings: 2,
      runs: 108,
      wickets: 3,
      overs: "13.3",
    },
  ],

  batting: [
    {
      player: "Rohan Mehta",
      runs: 115,
      balls: 70,
    },
    {
      player: "Arjun Sharma",
      runs: 42,
    },
  ],

  bowling: [
    {
      player: "Kabir Shah",
      wickets: 2,
      economy: 7.25,
    },
  ],

  leaders: {
    topScorers: [
      {
        player: "Rohan Mehta",
        value: 115,
      },
    ],
  },

  chase: {
    target: 211,
    runsRequired: 103,
    ballsRemaining: 39,
  },

  result: null,

  recentDeliveries: [
    {
      seq: 765432,
      innings: 2,
      overIndex: 13,
      ballIndex: 2,
      batRuns: 4,
      extraRuns: 0,
    },
  ],
} as unknown as MatchContext;

describe("getSupportedNumbers", () => {
  it("collects recorded batting statistics", () => {
    const numbers = getSupportedNumbers(context);

    expect(numbers.has("115")).toBe(true);
    expect(numbers.has("42")).toBe(true);
  });

  it("collects bowling statistics", () => {
    const numbers = getSupportedNumbers(context);

    expect(numbers.has("2")).toBe(true);
    expect(numbers.has("7.25")).toBe(true);
  });

  it("collects decimal overs", () => {
    expect(
      getSupportedNumbers(context).has("13.3")
    ).toBe(true);
  });

  it("normalizes equivalent decimal values", () => {
    expect(
      getSupportedNumbers(context).has("20")
    ).toBe(true);
  });

  it("collects chase information", () => {
    const numbers = getSupportedNumbers(context);

    expect(numbers.has("211")).toBe(true);
    expect(numbers.has("103")).toBe(true);
    expect(numbers.has("39")).toBe(true);
  });

  it("excludes internal identifiers", () => {
    const numbers = getSupportedNumbers(context);

    expect(numbers.has("987654")).toBe(false);
    expect(numbers.has("876543")).toBe(false);
    expect(numbers.has("765432")).toBe(false);
  });
});

describe("isNumericallyGrounded", () => {
  it.each([
    "Rohan Mehta scored 115 runs.",
    "Mumbai scored 210/1.",
    "Chennai are 108/3 after 13.3 overs.",
    "The target is 211 runs.",
    "103 runs are required from 39 balls.",
    "The economy rate is 7.25.",
    "The innings lasted 20.0 overs.",
    "The innings lasted 20 overs.",
    "The latest delivery went for 4 runs.",
    "The match is still in progress.",
    "Rohan scored １１５ runs.",
  ])("accepts supported numbers: %s", (answer) => {
    expect(
      isNumericallyGrounded(answer, context)
    ).toBe(true);
  });

  it.each([
    "Rohan scored 999 runs.",
    "Mumbai scored 157 runs.",
    "The run rate is 99.99.",
    "The target is 1,000 runs.",
    "The score is 987654.",
    "The score is 876543.",
    "The score is 765432.",
    "Rohan scored 115 runs from 999 balls.",
  ])("rejects unsupported numbers: %s", (answer) => {
    expect(
      isNumericallyGrounded(answer, context)
    ).toBe(false);
  });

  it("returns unique unsupported numbers", () => {
    expect(
      findUnsupportedNumbers(
        "999 runs, 999 balls and 888 wickets",
        context
      )
    ).toEqual(["999", "888"]);
  });

  it("documents the incorrect attribution limitation", () => {
    // 115 exists in the context, but belongs to Rohan.
    // Numerical membership alone cannot detect this.
    expect(
      isNumericallyGrounded(
        "Arjun Sharma scored 115 runs.",
        context
      )
    ).toBe(true);
  });
});
