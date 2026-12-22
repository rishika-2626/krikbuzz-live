
import { prisma } from "../lib/prisma.js";

export async function getMatchLeaderboard(
  matchId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const match = await tx.match.findUnique({
        where: { id: matchId },
        select: { id: true },
      });

      if (!match) {
        return null;
      }

      const totals = await tx.prediction.groupBy({
        by: ["userId"],

        where: {
          matchId,
          status: "SETTLED",
        },

        _sum: {
          points: true,
        },

        _count: {
          _all: true,
        },
      });

      if (totals.length === 0) {
        return [];
      }

      const correctPredictions =
        await tx.prediction.groupBy({
          by: ["userId"],

          where: {
            matchId,
            status: "SETTLED",
            points: 10,
          },

          _count: {
            _all: true,
          },
        });

      const correctMap = new Map(
        correctPredictions.map((entry) => [
          entry.userId,
          entry._count._all,
        ])
      );

      const users = await tx.user.findMany({
        where: {
          id: {
            in: totals.map((entry) => entry.userId),
          },
        },

        select: {
          id: true,
          name: true,
        },
      });

      const userMap = new Map(
        users.map((user) => [user.id, user.name])
      );

      const entries = totals.map((entry) => {
        const totalPredictions = entry._count._all;

        const correct =
          correctMap.get(entry.userId) ?? 0;

        return {
          userId: entry.userId,
          name: userMap.get(entry.userId) ?? "Unknown",
          points: entry._sum.points ?? 0,
          totalPredictions,
          correctPredictions: correct,

          accuracy: Number(
            ((correct / totalPredictions) * 100)
              .toFixed(2)
          ),
        };
      });

      entries.sort(
        (a, b) =>
          b.points - a.points ||
          b.correctPredictions - a.correctPredictions ||
          a.userId.localeCompare(b.userId)
      );

      return entries.map((entry, index) => ({
        rank: index + 1,
        ...entry,
      }));
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}
