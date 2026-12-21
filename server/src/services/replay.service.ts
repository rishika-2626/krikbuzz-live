import { prisma } from "../lib/prisma.js";
import { serializeBall } from "../utils/ball.serializer.js";
import type { BallEvent } from "../types/ball.types.js";

export async function getBallsSince(
  matchId: string,
  since: number
): Promise<BallEvent[]> {
  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      seq: {
        gt: since,
      },
    },
    include: {
      scriptBall: true,
    },
    orderBy: {
      seq: "asc",
    },
  });

  return balls.map(serializeBall);
}

export async function getBallBatch(
  matchId: string,
  since: number,
  through: number,
  limit = 500
): Promise<BallEvent[]> {
  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      seq: {
        gt: since,
        lte: through,
      },
    },
    include: {
      scriptBall: true,
    },
    orderBy: {
      seq: "asc",
    },
    take: limit,
  });

  return balls.map(serializeBall);
}