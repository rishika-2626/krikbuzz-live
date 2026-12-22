
import type { Delivery } from "./cricket.types.js";

export type ApiPredictionBucket =
  | "0-5"
  | "6-10"
  | "11+";

export type PredictionBucket =
  | "LOW"
  | "MEDIUM"
  | "HIGH";

const API_TO_DB_BUCKET: Record<
  ApiPredictionBucket,
  PredictionBucket
> = {
  "0-5": "LOW",
  "6-10": "MEDIUM",
  "11+": "HIGH",
};

const DB_TO_API_BUCKET: Record<
  PredictionBucket,
  ApiPredictionBucket
> = {
  LOW: "0-5",
  MEDIUM: "6-10",
  HIGH: "11+",
};

const BUCKET_RANK: Record<
  PredictionBucket,
  number
> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
};

export function toDatabaseBucket(
  bucket: ApiPredictionBucket
): PredictionBucket {
  return API_TO_DB_BUCKET[bucket];
}

export function toApiBucket(
  bucket: PredictionBucket
): ApiPredictionBucket {
  return DB_TO_API_BUCKET[bucket];
}

export function getRunBucket(
  runs: number
): PredictionBucket {
  if (
    !Number.isSafeInteger(runs) ||
    runs < 0
  ) {
    throw new Error(
      "Runs must be a non-negative integer"
    );
  }

  if (runs <= 5) {
    return "LOW";
  }

  if (runs <= 10) {
    return "MEDIUM";
  }

  return "HIGH";
}

export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actual: PredictionBucket
): number {
  const distance = Math.abs(
    BUCKET_RANK[predicted] -
    BUCKET_RANK[actual]
  );

  if (distance === 0) {
    return 10;
  }

  if (distance === 1) {
    return 3;
  }

  return 0;
}

export function calculateOverRuns(
  deliveries: readonly Pick<
    Delivery,
    "batRuns" | "extraRuns"
  >[]
): number {
  return deliveries.reduce(
    (total, delivery) =>
      total +
      delivery.batRuns +
      delivery.extraRuns,
    0
  );
}

export interface PredictionResult {
  actualRuns: number;
  actualBucket: PredictionBucket;
  points: number;
}

export function evaluatePrediction(
  predicted: PredictionBucket,
  actualRuns: number
): PredictionResult {
  const actualBucket =
    getRunBucket(actualRuns);

  return {
    actualRuns,
    actualBucket,
    points: calculatePredictionPoints(
      predicted,
      actualBucket
    ),
  };
}
