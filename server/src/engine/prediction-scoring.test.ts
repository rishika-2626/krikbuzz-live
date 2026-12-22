
import { describe, expect, it } from "vitest";

import {
  toDatabaseBucket,
  toApiBucket,
  getRunBucket,
  calculatePredictionPoints,
  calculateOverRuns,
  evaluatePrediction,
} from "./prediction-scoring.js";

import type {
  ApiPredictionBucket,
  PredictionBucket,
} from "./prediction-scoring.js";

describe("Prediction bucket conversion", () => {
  it.each<
    [ApiPredictionBucket, PredictionBucket]
  >([
    ["0-5", "LOW"],
    ["6-10", "MEDIUM"],
    ["11+", "HIGH"],
  ])(
    "converts %s to %s and back",
    (apiBucket, dbBucket) => {
      expect(
        toDatabaseBucket(apiBucket)
      ).toBe(dbBucket);

      expect(
        toApiBucket(dbBucket)
      ).toBe(apiBucket);
    }
  );
});

describe("Actual run bucket", () => {
  it.each<[number, PredictionBucket]>([
    [0, "LOW"],
    [1, "LOW"],
    [5, "LOW"],
    [6, "MEDIUM"],
    [8, "MEDIUM"],
    [10, "MEDIUM"],
    [11, "HIGH"],
    [36, "HIGH"],
    [50, "HIGH"],
  ])(
    "classifies %i runs as %s",
    (runs, expected) => {
      expect(
        getRunBucket(runs)
      ).toBe(expected);
    }
  );

  it.each([
    -1,
    1.5,
    NaN,
    Infinity,
  ])(
    "rejects invalid run total %s",
    (runs) => {
      expect(() =>
        getRunBucket(runs)
      ).toThrow(
        "Runs must be a non-negative integer"
      );
    }
  );
});

describe("Prediction points", () => {
  it.each<
    [PredictionBucket, PredictionBucket, number]
  >([
    ["LOW", "LOW", 10],
    ["LOW", "MEDIUM", 3],
    ["LOW", "HIGH", 0],

    ["MEDIUM", "LOW", 3],
    ["MEDIUM", "MEDIUM", 10],
    ["MEDIUM", "HIGH", 3],

    ["HIGH", "LOW", 0],
    ["HIGH", "MEDIUM", 3],
    ["HIGH", "HIGH", 10],
  ])(
    "awards %s vs %s: %i points",
    (predicted, actual, points) => {
      expect(
        calculatePredictionPoints(
          predicted,
          actual
        )
      ).toBe(points);
    }
  );
});

describe("Over run calculation", () => {
  it("calculates runs from six legal deliveries", () => {
    expect(
      calculateOverRuns([
        { batRuns: 4, extraRuns: 0 },
        { batRuns: 1, extraRuns: 0 },
        { batRuns: 0, extraRuns: 0 },
        { batRuns: 2, extraRuns: 0 },
        { batRuns: 0, extraRuns: 0 },
        { batRuns: 4, extraRuns: 0 },
      ])
    ).toBe(11);
  });

  it("includes wide runs", () => {
    expect(
      calculateOverRuns([
        { batRuns: 4, extraRuns: 0 },
        { batRuns: 0, extraRuns: 1 },
        { batRuns: 1, extraRuns: 0 },
      ])
    ).toBe(6);
  });

  it("includes no-ball penalty and bat runs", () => {
    expect(
      calculateOverRuns([
        { batRuns: 4, extraRuns: 1 },
        { batRuns: 2, extraRuns: 0 },
      ])
    ).toBe(7);
  });

  it("includes byes and leg-byes", () => {
    expect(
      calculateOverRuns([
        { batRuns: 0, extraRuns: 2 },
        { batRuns: 0, extraRuns: 1 },
      ])
    ).toBe(3);
  });

  it("handles a maiden over", () => {
    expect(
      calculateOverRuns(
        Array.from(
          { length: 6 },
          () => ({
            batRuns: 0,
            extraRuns: 0,
          })
        )
      )
    ).toBe(0);
  });

  it("handles a partially completed over", () => {
    expect(
      calculateOverRuns([
        { batRuns: 6, extraRuns: 0 },
        { batRuns: 4, extraRuns: 0 },
      ])
    ).toBe(10);
  });

  it("returns zero for an empty delivery list", () => {
    expect(
      calculateOverRuns([])
    ).toBe(0);
  });
});

describe("Prediction evaluation", () => {
  it("evaluates a correct prediction", () => {
    expect(
      evaluatePrediction("HIGH", 14)
    ).toEqual({
      actualRuns: 14,
      actualBucket: "HIGH",
      points: 10,
    });
  });

  it("evaluates an adjacent prediction", () => {
    expect(
      evaluatePrediction("LOW", 8)
    ).toEqual({
      actualRuns: 8,
      actualBucket: "MEDIUM",
      points: 3,
    });
  });

  it("evaluates an incorrect prediction", () => {
    expect(
      evaluatePrediction("HIGH", 2)
    ).toEqual({
      actualRuns: 2,
      actualBucket: "LOW",
      points: 0,
    });
  });
});
