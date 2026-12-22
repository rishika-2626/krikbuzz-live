
import { describe, it, expect } from "vitest";

import type { Delivery } from "./cricket.types.js";

import {
  generateFallbackCommentary,
} from "./commentary.js";

const baseDelivery: Delivery = {
  innings: 1,
  striker: "Arjun Sharma",
  bowler: "Ravi Kumar",
  batRuns: 0,
  extraRuns: 0,
  extraType: null,
  wicketType: null,
  playerOut: null,
};

function commentary(
  overrides: Partial<Delivery> = {}
): string {
  return generateFallbackCommentary({
    ...baseDelivery,
    ...overrides,
  });
}

describe("Fallback commentary", () => {
  it("includes the striker and bowler", () => {
    expect(commentary()).toContain(
      "Ravi Kumar to Arjun Sharma"
    );
  });

  it("describes a dot ball", () => {
    expect(commentary()).toContain("Dot ball");
  });

  it("describes a single", () => {
    expect(
      commentary({ batRuns: 1 })
    ).toContain("1 run off the bat");
  });

  it("describes two runs", () => {
    expect(
      commentary({ batRuns: 2 })
    ).toContain("2 runs off the bat");
  });

  it("describes four runs", () => {
    expect(
      commentary({ batRuns: 4 })
    ).toContain("FOUR");
  });

  it("describes six runs", () => {
    expect(
      commentary({ batRuns: 6 })
    ).toContain("SIX");
  });

  it("describes a wide", () => {
    expect(
      commentary({
        extraType: "WIDE",
        extraRuns: 1,
      })
    ).toContain("Wide ball");
  });

  it("describes multiple wide runs", () => {
    expect(
      commentary({
        extraType: "WIDE",
        extraRuns: 3,
      })
    ).toContain("3 runs in extras");
  });

  it("describes a no-ball", () => {
    expect(
      commentary({
        extraType: "NO_BALL",
        extraRuns: 1,
      })
    ).toContain("No-ball");
  });

  it("describes a bye", () => {
    expect(
      commentary({
        extraType: "BYE",
        extraRuns: 1,
      })
    ).toContain("1 bye");
  });

  it("describes leg byes", () => {
    expect(
      commentary({
        extraType: "LEG_BYE",
        extraRuns: 2,
      })
    ).toContain("2 leg byes");
  });

  it("describes a wicket", () => {
    const result = commentary({
      wicketType: "BOWLED",
      playerOut: "Arjun Sharma",
    });

    expect(result).toContain("WICKET");
    expect(result).toContain("Arjun Sharma is out");
    expect(result).toContain("bowled");
  });

  it("handles a no-ball with six runs", () => {
    const result = commentary({
      batRuns: 6,
      extraType: "NO_BALL",
      extraRuns: 1,
    });

    expect(result).toContain("SIX");
    expect(result).toContain("No-ball");
  });

  it("handles runs and a run-out together", () => {
    const result = commentary({
      batRuns: 1,
      wicketType: "RUN_OUT",
      playerOut: "Arjun Sharma",
    });

    expect(result).toContain("1 run");
    expect(result).toContain("run out");
    expect(result).not.toContain("Dot ball");
  });

  it("identifies a dismissed non-striker", () => {
    const result = commentary({
      wicketType: "RUN_OUT",
      playerOut: "Rohan Mehta",
    });

    expect(result).toContain("Rohan Mehta is out");
  });

  it("produces deterministic commentary", () => {
    expect(commentary()).toBe(commentary());
  });
});
