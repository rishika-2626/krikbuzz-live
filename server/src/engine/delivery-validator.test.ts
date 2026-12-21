import { describe, expect, it } from "vitest";

import type { Delivery } from "./cricket.types.js";

import {
  validateDelivery,
  InvalidDeliveryError,
} from "./delivery-validator.js";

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

describe("validateDelivery", () => {
  const validDeliveries: Partial<Delivery>[] = [
    {},
    { batRuns: 4 },
    { batRuns: 6 },
    { extraType: "WIDE", extraRuns: 1 },
    { extraType: "WIDE", extraRuns: 5 },
    {
      extraType: "NO_BALL",
      extraRuns: 1,
      batRuns: 4,
    },
    { extraType: "BYE", extraRuns: 2 },
    { extraType: "LEG_BYE", extraRuns: 1 },
    {
      wicketType: "BOWLED",
      playerOut: "Batter A",
    },
    {
      extraType: "WIDE",
      extraRuns: 1,
      wicketType: "STUMPED",
      playerOut: "Batter A",
    },
    {
      extraType: "NO_BALL",
      extraRuns: 1,
      wicketType: "RUN_OUT",
      playerOut: "Batter B",
    },
  ];

  it.each(validDeliveries)(
    "accepts valid delivery %j",
    (overrides) => {
      expect(() =>
        validateDelivery(makeDelivery(overrides))
      ).not.toThrow();
    }
  );

  const invalidDeliveries: Partial<Delivery>[] = [
    { batRuns: -1 },
    { batRuns: 1.5 },
    { extraRuns: -1 },
    { extraRuns: 1 },
    { extraType: "WIDE", extraRuns: 0 },
    {
      extraType: "WIDE",
      extraRuns: 1,
      batRuns: 4,
    },
    { extraType: "NO_BALL", extraRuns: 0 },
    {
      extraType: "BYE",
      extraRuns: 1,
      batRuns: 2,
    },
    { extraType: "LEG_BYE", extraRuns: 0 },
    { wicketType: "BOWLED" },
    { playerOut: "Batter A" },
    {
      extraType: "NO_BALL",
      extraRuns: 1,
      wicketType: "CAUGHT",
      playerOut: "Batter A",
    },
    {
      extraType: "WIDE",
      extraRuns: 1,
      wicketType: "LBW",
      playerOut: "Batter A",
    },
    {
      wicketType: "BOWLED",
      playerOut: "Batter B",
    },
    {
      wicketType: "CAUGHT",
      playerOut: "Batter A",
      batRuns: 4,
    },
    { striker: "" },
    { bowler: " " },
  ];

  it.each(invalidDeliveries)(
    "rejects invalid delivery %j",
    (overrides) => {
      expect(() =>
        validateDelivery(makeDelivery(overrides))
      ).toThrow(InvalidDeliveryError);
    }
  );

  it("rejects a caught dismissal on a free hit", () => {
    expect(() =>
      validateDelivery(
        makeDelivery({
          wicketType: "CAUGHT",
          playerOut: "Batter A",
        }),
        true
      )
    ).toThrow(InvalidDeliveryError);
  });

  it("allows a run-out on a free hit", () => {
    expect(() =>
      validateDelivery(
        makeDelivery({
          wicketType: "RUN_OUT",
          playerOut: "Batter B",
        }),
        true
      )
    ).not.toThrow();
  });
});