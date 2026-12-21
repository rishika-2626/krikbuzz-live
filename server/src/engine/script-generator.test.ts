import { describe, expect, it } from "vitest";

import { generateMatchScript } from "./script-generator.js";
import { validateDelivery } from "./delivery-validator.js";

import {
  calculateScore,
  isLegalDelivery,
} from "./scoring.js";

import {
  isInningsComplete,
} from "./match-rules.js";

import { TEAM_A, TEAM_B } from "./teams.js";

describe("generateMatchScript", () => {
  const script = generateMatchScript(42);

  it("generates deterministic matches", () => {
    expect(generateMatchScript(42)).toEqual(script);
  });

  it("generates both innings", () => {
    expect(
      script.deliveries.some((d) => d.innings === 1)
    ).toBe(true);

    expect(
      script.deliveries.some((d) => d.innings === 2)
    ).toBe(true);
  });

  it("validates every generated delivery", () => {
    for (const delivery of script.deliveries) {
      expect(() =>
        validateDelivery(delivery, delivery.isFreeHit)
      ).not.toThrow();
    }
  });

  it("assigns consecutive script positions", () => {
    script.deliveries.forEach((delivery, index) => {
      expect(delivery.position).toBe(index);
    });
  });

  it("reconstructs both innings correctly", () => {
    expect(
      calculateScore(
        script.deliveries.filter((d) => d.innings === 1)
      )
    ).toEqual(script.firstInnings);

    expect(
      calculateScore(
        script.deliveries.filter((d) => d.innings === 2)
      )
    ).toEqual(script.secondInnings);
  });

  it("completes both innings", () => {
    expect(
      isInningsComplete(script.firstInnings)
    ).toBe(true);

    expect(
      isInningsComplete(
        script.secondInnings,
        script.target
      )
    ).toBe(true);
  });

  it("produces a match result", () => {
    expect(script.result).not.toBeNull();
  });

  it("never exceeds innings limits", () => {
    for (const score of [
      script.firstInnings,
      script.secondInnings,
    ]) {
      expect(score.legalBalls).toBeLessThanOrEqual(120);
      expect(score.wickets).toBeLessThanOrEqual(10);
    }
  });

  it("uses players from the correct teams", () => {
    for (const delivery of script.deliveries) {
      const batting =
        delivery.innings === 1 ? TEAM_A : TEAM_B;

      const bowling =
        delivery.innings === 1 ? TEAM_B : TEAM_A;

      expect(batting.players).toContain(delivery.striker);
      expect(batting.players).toContain(delivery.nonStriker);
      expect(bowling.bowlers).toContain(delivery.bowler);

      expect(delivery.striker).not.toBe(
        delivery.nonStriker
      );
    }
  });

  it("never allows a dismissed batter to return", () => {
    for (const innings of [1, 2]) {
      const dismissed = new Set<string>();

      for (const delivery of script.deliveries.filter(
        (d) => d.innings === innings
      )) {
        expect(dismissed.has(delivery.striker)).toBe(false);
        expect(dismissed.has(delivery.nonStriker)).toBe(false);

        if (delivery.playerOut) {
          dismissed.add(delivery.playerOut);
        }
      }
    }
  });

  it("limits bowlers to four overs", () => {
    for (const innings of [1, 2]) {
      const counts = new Map<string, number>();

      for (const delivery of script.deliveries.filter(
        (d) => d.innings === innings
      )) {
        if (isLegalDelivery(delivery)) {
          counts.set(
            delivery.bowler,
            (counts.get(delivery.bowler) ?? 0) + 1
          );
        }
      }

      for (const count of counts.values()) {
        expect(count).toBeLessThanOrEqual(24);
      }
    }
  });

  it("tracks free hits correctly", () => {
    for (const innings of [1, 2]) {
      let expectedFreeHit = false;

      for (const delivery of script.deliveries.filter(
        (d) => d.innings === innings
      )) {
        expect(delivery.isFreeHit).toBe(expectedFreeHit);

        if (delivery.extraType === "NO_BALL") {
          expectedFreeHit = true;
        } else if (isLegalDelivery(delivery)) {
          expectedFreeHit = false;
        }
      }
    }
  });

  it("generates valid matches across multiple seeds", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const match = generateMatchScript(seed);

      expect(match.result).not.toBeNull();

      for (const delivery of match.deliveries) {
        validateDelivery(delivery, delivery.isFreeHit);
      }
    }
  });
});