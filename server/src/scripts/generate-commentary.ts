
import "dotenv/config";

import { prisma } from "../lib/prisma.js";

import {
  generateBatchCommentary,
} from "../services/commentary.service.js";

import {
  isAIConfigured,
} from "../services/ai.service.js";

const BATCH_SIZE = 10;
const BATCH_DELAY_MS = 20000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

async function main() {
  if (!isAIConfigured()) {
    throw new Error("GROQ_API_KEY is missing");
  }

  // Prevent accidental production writes.
  const databaseUrl = new URL(
    process.env.DATABASE_URL ?? ""
  );

  if (
    databaseUrl.hostname !== "localhost" ||
    databaseUrl.port !== "5433" ||
    databaseUrl.pathname !== "/krikbuzz_dev"
  ) {
    throw new Error(
      "Commentary generation currently requires the local database"
    );
  }

  const dryRun = process.argv.includes("--dry-run");

  const deliveries = await prisma.scriptBall.findMany({
    where: {
      matchId: "demo",
      commentary: null,
    },
    orderBy: {
      position: "asc",
    },
    select: {
      id: true,
      striker: true,
      bowler: true,
      batRuns: true,
      extraRuns: true,
      extraType: true,
      wicketType: true,
      playerOut: true,
      isFreeHit: true,
    },
    ...(dryRun ? { take: BATCH_SIZE } : {}),
  });

  console.log(
    `Deliveries requiring commentary: ${deliveries.length}`
  );

  console.log(
    `Mode: ${dryRun ? "DRY RUN" : "GENERATE"}`
  );

  if (deliveries.length === 0) {
    console.log("All deliveries already have commentary.");
    return;
  }

  let generated = 0;
  let failed = 0;

  const totalBatches = Math.ceil(
    deliveries.length / BATCH_SIZE
  );

  for (
    let i = 0;
    i < deliveries.length;
    i += BATCH_SIZE
  ) {
    const batch = deliveries.slice(i, i + BATCH_SIZE);

    const batchNumber =
      Math.floor(i / BATCH_SIZE) + 1;

    console.log(
      `\nBatch ${batchNumber}/${totalBatches}`
    );

    try {
      const started = Date.now();

      const results =
        await generateBatchCommentary(batch);

      if (dryRun) {
        for (const result of results) {
          const facts = batch.find(
            (delivery) => delivery.id === result.id
          );

          console.log({
            facts,
            commentary: result.commentary,
          });
        }

        console.log(
          "Dry run complete. No database writes."
        );

        return;
      }

      const updates = await prisma.$transaction(
        results.map((result) =>
          prisma.scriptBall.updateMany({
            where: {
              id: result.id,
              matchId: "demo",
              commentary: null,
            },
            data: {
              commentary: result.commentary,
            },
          })
        )
      );

      const saved = updates.reduce(
        (sum, update) => sum + update.count,
        0
      );

      generated += saved;

      console.log(
        `Saved ${saved} commentaries in ${
          Date.now() - started
        }ms`
      );
    } catch (error) {
      failed += batch.length;

      console.error(
        `Batch ${batchNumber} failed:`,
        error instanceof Error
          ? error.message
          : "Unknown error"
      );

      console.log(
        "Stopping to avoid wasting API quota. " +
        "Rerun the script to resume."
      );

      process.exitCode = 1;
      break;
    }

    if (i + BATCH_SIZE < deliveries.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  const remaining = await prisma.scriptBall.count({
    where: {
      matchId: "demo",
      commentary: null,
    },
  });

  console.table({
    "Successfully saved": generated,
    "Failed batch deliveries": failed,
    "Remaining deliveries": remaining,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
