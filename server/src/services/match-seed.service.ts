import { prisma } from "../lib/prisma.js";
import { generateMatchScript } from "../engine/script-generator.js";

export async function seedDemoMatch() {
  const script = generateMatchScript(42);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.match.findUnique({
      where: {
        id: script.matchId,
      },
      include: {
        _count: {
          select: {
            scriptBalls: true,
          },
        },
      },
    });

    // Never reset an existing match.
    if (existing) {
      if (existing._count.scriptBalls === 0) {
        throw new Error(
          "Demo match exists but its script is missing"
        );
      }

      return {
        created: false,
        matchId: existing.id,
        deliveries: existing._count.scriptBalls,
      };
    }

    // Create the match.
    await tx.match.create({
      data: {
        id: script.matchId,
        teamA: script.teamA,
        teamB: script.teamB,
        nextSeq: 1,
        cycle: 1,
        scriptIndex: 0,
      },
    });

    // Insert all scripted deliveries.
    const inserted = await tx.scriptBall.createMany({
      data: script.deliveries.map((delivery) => ({
        matchId: script.matchId,
        position: delivery.position,
        innings: delivery.innings,
        over: delivery.over,
        ball: delivery.ball,
        striker: delivery.striker,
        nonStriker: delivery.nonStriker,
        bowler: delivery.bowler,
        batRuns: delivery.batRuns,
        extraRuns: delivery.extraRuns,
        extraType: delivery.extraType,
        wicketType: delivery.wicketType,
        playerOut: delivery.playerOut,
        isFreeHit: delivery.isFreeHit,
      })),
    });

    return {
      created: true,
      matchId: script.matchId,
      deliveries: inserted.count,
    };
  });
}