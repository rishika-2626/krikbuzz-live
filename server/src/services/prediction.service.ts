
import { prisma } from "../lib/prisma.js";

import {
  toDatabaseBucket,
  toApiBucket,
} from "../engine/prediction-scoring.js";

import type {
  PredictionInput,
} from "../validators/prediction.validator.js";

interface MatchCursor {
  id: string;
  nextSeq: number;
  cycle: number;
  scriptIndex: number;
}

export class PredictionError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "PredictionError";
  }
}

export async function submitPrediction(
  userId: string,
  matchId: string,
  input: PredictionInput
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Acquire the same lock used by tick().
        const matches =
          await tx.$queryRaw<MatchCursor[]>`
            SELECT
              id,
              "nextSeq",
              cycle,
              "scriptIndex"
            FROM matches
            WHERE id = ${matchId}
            FOR UPDATE
          `;

        const match = matches[0];

        if (!match) {
          throw new PredictionError(
            "Match not found",
            404
          );
        }

        // Read only the latest committed delivery
        // belonging to the active cycle.
        const latestBall =
          await tx.ball.findFirst({
            where: {
              matchId,
              cycle: match.cycle,
            },

            orderBy: {
              seq: "desc",
            },

            select: {
              scriptBall: {
                select: {
                  innings: true,
                  over: true,
                  ball: true,
                  extraType: true,
                },
              },
            },
          });

        // Check whether any delivery has already
        // occurred in the requested over.
        const started =
          await tx.ball.findFirst({
            where: {
              matchId,
              cycle: match.cycle,

              scriptBall: {
                innings: input.innings,
                over: input.over,
              },
            },

            select: {
              seq: true,
            },
          });

        if (started) {
          throw new PredictionError(
            "Predictions are locked for this over",
            409
          );
        }

        let eligibleInnings = 1;
        let eligibleOver = 0;

        if (latestBall) {
          const latest =
            latestBall.scriptBall;

          eligibleInnings =
            latest.innings;

          eligibleOver =
            latest.over + 1;

          // The cursor identifies the next delivery.
          // Read scheduling metadata only.
          const nextDelivery =
            await tx.scriptBall.findUnique({
              where: {
                matchId_position: {
                  matchId,
                  position: match.scriptIndex,
                },
              },

              select: {
                innings: true,
                over: true,
              },
            });

          if (!nextDelivery) {
            throw new Error(
              "Missing next scripted delivery"
            );
          }

          // If the previous innings has ended,
          // predictions open for the new innings.
          if (
            nextDelivery.innings !==
            latest.innings
          ) {
            eligibleInnings =
              nextDelivery.innings;

            eligibleOver =
              nextDelivery.over;
          }
        }

        if (
          eligibleOver > 19 ||
          input.innings !== eligibleInnings ||
          input.over !== eligibleOver
        ) {
          throw new PredictionError(
            "Predictions are only open for the next upcoming over",
            409
          );
        }

        const prediction =
          await tx.prediction.create({
            data: {
              userId,
              matchId,

              cycle: match.cycle,

              innings: input.innings,
              over: input.over,

              bucket: toDatabaseBucket(
                input.bucket
              ),
            },
          });

        return {
          id: prediction.id,

          matchId: prediction.matchId,
          cycle: prediction.cycle,

          innings: prediction.innings,
          over: prediction.over,

          bucket: toApiBucket(
            prediction.bucket
          ),

          status: prediction.status,
          points: prediction.points,

          createdAt:
            prediction.createdAt.toISOString(),
        };
      }
    );
  } catch (error) {
    // PostgreSQL uniqueness constraint is the
    // final protection against duplicate submissions.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new PredictionError(
        "You have already predicted this over",
        409
      );
    }

    throw error;
  }
}
