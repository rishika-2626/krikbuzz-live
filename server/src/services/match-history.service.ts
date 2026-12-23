import { prisma } from "../lib/prisma.js";

import {
  buildMatchSnapshot,
} from "./match.service.js";

import {
  serializeBall,
} from "../utils/ball.serializer.js";

import type {
  MatchSnapshot,
} from "../types/match.types.js";

export async function getHistoricalMatchSnapshot(
  matchId: string,
  cycle: number
): Promise<MatchSnapshot | null> {
  return prisma.$transaction(
    async (tx) => {
      const match = await tx.match.findUnique({
        where: {
          id: matchId,
        },
        select: {
          id: true,
          teamA: true,
          teamB: true,
        },
      });

      if (!match) {
        return null;
      }

      const storedBalls = await tx.ball.findMany({
        where: {
          matchId,
          cycle,
        },
        include: {
          scriptBall: true,
        },
        orderBy: {
          seq: "asc",
        },
      });

      if (storedBalls.length === 0) {
        return null;
      }

      const balls = storedBalls.map(serializeBall);

      return buildMatchSnapshot({
        id: match.id,
        teamA: match.teamA,
        teamB: match.teamB,
        cycle,
        lastSeq: balls[balls.length - 1].seq,
        balls,
      });
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}