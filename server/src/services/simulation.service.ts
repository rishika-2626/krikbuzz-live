
import { prisma } from "../lib/prisma.js";
import { serializeBall } from "../utils/ball.serializer.js";

import {
  settleOverPredictions,
  voidRemainingPredictions,
} from "./prediction-settlement.service.js";

import type {
  BallEvent,
} from "../types/ball.types.js";

interface MatchCursor {
  id: string;
  nextSeq: number;
  cycle: number;
  scriptIndex: number;
}

export async function tick(
  matchId = "demo"
): Promise<BallEvent> {
  return prisma.$transaction(async (tx) => {
    // Lock this match until the transaction finishes.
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
      throw new Error(
        `Match ${matchId} not found`
      );
    }

    // Retrieve the next scripted delivery.
    const scriptBall =
      await tx.scriptBall.findUnique({
        where: {
          matchId_position: {
            matchId,
            position: match.scriptIndex,
          },
        },
      });

    if (!scriptBall) {
      throw new Error(
        `Missing script position ${match.scriptIndex}`
      );
    }

    // Read next-delivery scheduling metadata.
    const nextScriptBall =
      await tx.scriptBall.findUnique({
        where: {
          matchId_position: {
            matchId,
            position: match.scriptIndex + 1,
          },
        },

        select: {
          id: true,
          innings: true,
          over: true,
        },
      });

    const cycleComplete =
      nextScriptBall === null;

    const inningsComplete =
      nextScriptBall === null ||
      nextScriptBall.innings !==
        scriptBall.innings;

    const overComplete =
      nextScriptBall === null ||
      nextScriptBall.innings !==
        scriptBall.innings ||
      nextScriptBall.over !==
        scriptBall.over;

    // Persist the actual live delivery.
    const ball = await tx.ball.create({
      data: {
        matchId,
        seq: match.nextSeq,
        cycle: match.cycle,
        scriptBallId: scriptBall.id,
      },

      include: {
        scriptBall: true,
      },
    });

    // Settle predictions only when an over ends.
    if (overComplete) {
      await settleOverPredictions(tx, {
        matchId,
        cycle: match.cycle,
        innings: scriptBall.innings,
        over: scriptBall.over,
      });
    }

    // Void predictions for overs that never occur.
    if (cycleComplete) {
      await voidRemainingPredictions(
        tx,
        matchId,
        match.cycle
      );
    } else if (inningsComplete) {
      await voidRemainingPredictions(
        tx,
        matchId,
        match.cycle,
        scriptBall.innings
      );
    }

    // Advance the persistent cursor.
    await tx.match.update({
      where: {
        id: matchId,
      },

      data: {
        nextSeq: {
          increment: 1,
        },

        scriptIndex: cycleComplete
          ? 0
          : match.scriptIndex + 1,

        cycle: cycleComplete
          ? match.cycle + 1
          : match.cycle,
      },
    });

    return serializeBall(ball);
  });
}
