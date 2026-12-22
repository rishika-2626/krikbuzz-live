
import type {
  Prisma,
} from "../generated/prisma/client.js";

import {
  calculateOverRuns,
  getRunBucket,
  calculatePredictionPoints,
} from "../engine/prediction-scoring.js";

import type {
  PredictionBucket,
} from "../engine/prediction-scoring.js";

interface OverContext {
  matchId: string;
  cycle: number;
  innings: number;
  over: number;
}

export async function settleOverPredictions(
  tx: Prisma.TransactionClient,
  context: OverContext
): Promise<number> {
  const pendingFilter = {
    matchId: context.matchId,
    cycle: context.cycle,
    innings: context.innings,
    over: context.over,
    status: "PENDING" as const,
  };

  // Skip run calculation if nobody predicted
  // this over.
  const pendingCount =
    await tx.prediction.count({
      where: pendingFilter,
    });

  if (pendingCount === 0) {
    return 0;
  }

  // Read actual persisted deliveries only.
  const deliveries =
    await tx.ball.findMany({
      where: {
        matchId: context.matchId,
        cycle: context.cycle,

        scriptBall: {
          innings: context.innings,
          over: context.over,
        },
      },

      select: {
        scriptBall: {
          select: {
            batRuns: true,
            extraRuns: true,
          },
        },
      },
    });

  if (deliveries.length === 0) {
    throw new Error(
      "Cannot settle an over without deliveries"
    );
  }

  const actualRuns = calculateOverRuns(
    deliveries.map(
      (delivery) => delivery.scriptBall
    )
  );

  const actualBucket =
    getRunBucket(actualRuns);

  const buckets: PredictionBucket[] = [
    "LOW",
    "MEDIUM",
    "HIGH",
  ];

  const settledAt = new Date();

  let settledCount = 0;

  // At most three bulk updates, regardless
  // of how many fans submitted predictions.
  for (const bucket of buckets) {
    const result =
      await tx.prediction.updateMany({
        where: {
          ...pendingFilter,
          bucket,
        },

        data: {
          status: "SETTLED",
          actualRuns,
          actualBucket,

          points: calculatePredictionPoints(
            bucket,
            actualBucket
          ),

          settledAt,
        },
      });

    settledCount += result.count;
  }

  return settledCount;
}

export async function voidRemainingPredictions(
  tx: Prisma.TransactionClient,
  matchId: string,
  cycle: number,
  innings?: number
): Promise<number> {
  const result =
    await tx.prediction.updateMany({
      where: {
        matchId,
        cycle,
        status: "PENDING",

        ...(innings !== undefined
          ? { innings }
          : {}),
      },

      data: {
        status: "VOID",
        settledAt: new Date(),
      },
    });

  return result.count;
}
