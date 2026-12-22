
import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const MATCH_ID = "demo";

const FILE_PATH = resolve(
  process.cwd(),
  "commentary-cache.json"
);

const deliverySchema = z.strictObject({
  position: z.number().int().nonnegative(),
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0).max(19),
  ball: z.number().int().min(0).max(5),
  striker: z.string(),
  nonStriker: z.string(),
  bowler: z.string(),
  batRuns: z.number().int().nonnegative(),
  extraRuns: z.number().int().nonnegative(),
  extraType: z.string().nullable(),
  wicketType: z.string().nullable(),
  playerOut: z.string().nullable(),
  isFreeHit: z.boolean(),
  commentary: z.string().trim().min(5).max(300),
});

const cacheSchema = z.strictObject({
  version: z.literal(1),
  matchId: z.literal("demo"),
  deliveries: z.array(deliverySchema).length(245),
});

const deliverySelect = {
  position: true,
  innings: true,
  over: true,
  ball: true,
  striker: true,
  nonStriker: true,
  bowler: true,
  batRuns: true,
  extraRuns: true,
  extraType: true,
  wicketType: true,
  playerOut: true,
  isFreeHit: true,
  commentary: true,
} as const;

function isLocalDatabase(): boolean {
  const url = new URL(
    process.env.DATABASE_URL ?? ""
  );

  return (
    url.hostname === "localhost" &&
    url.port === "5433" &&
    url.pathname === "/krikbuzz_dev"
  );
}

async function exportCache() {
  if (!isLocalDatabase()) {
    throw new Error(
      "Export requires the local development database"
    );
  }

  const deliveries = await prisma.scriptBall.findMany({
    where: { matchId: MATCH_ID },
    orderBy: { position: "asc" },
    select: deliverySelect,
  });

  const cache = cacheSchema.parse({
    version: 1,
    matchId: MATCH_ID,
    deliveries,
  });

  await writeFile(
    FILE_PATH,
    JSON.stringify(cache, null, 2),
    "utf8"
  );

  console.log(
    `Exported ${deliveries.length} commentaries`
  );

  console.log(`File: ${FILE_PATH}`);
}

async function importCache() {
  const local = isLocalDatabase();
  const dryRun = process.argv.includes("--dry-run");
  const allowProduction =
    process.argv.includes("--allow-production");

  if (!local && !allowProduction) {
    throw new Error(
      "Non-local imports require --allow-production"
    );
  }

  const raw = await readFile(FILE_PATH, "utf8");
  const cache = cacheSchema.parse(JSON.parse(raw));

  const positions = new Set(
    cache.deliveries.map((delivery) => delivery.position)
  );

  if (positions.size !== cache.deliveries.length) {
    throw new Error("Duplicate delivery positions");
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.scriptBall.findMany({
        where: { matchId: MATCH_ID },
        orderBy: { position: "asc" },
        select: deliverySelect,
      });

      if (existing.length !== cache.deliveries.length) {
        throw new Error("Delivery count mismatch");
      }

      const existingByPosition = new Map(
        existing.map((delivery) => [
          delivery.position,
          delivery,
        ])
      );

      let unchanged = 0;
      let pending = 0;

      const updates: {
        position: number;
        commentary: string;
      }[] = [];

      for (const delivery of cache.deliveries) {
        const target = existingByPosition.get(
          delivery.position
        );

        if (!target) {
          throw new Error(
            `Missing position ${delivery.position}`
          );
        }

        const {
          commentary: sourceCommentary,
          ...sourceFacts
        } = delivery;

        const {
          commentary: targetCommentary,
          ...targetFacts
        } = target;

        for (const key of Object.keys(
          sourceFacts
        ) as (keyof typeof sourceFacts)[]) {
          if (sourceFacts[key] !== targetFacts[key]) {
            throw new Error(
              `Fact mismatch at position ${
                delivery.position
              }: ${key}`
            );
          }
        }

        if (sourceCommentary === targetCommentary) {
          unchanged++;
          continue;
        }

        if (targetCommentary?.trim()) {
          throw new Error(
            `Conflicting commentary at position ${
              delivery.position
            }`
          );
        }

        pending++;

        updates.push({
          position: delivery.position,
          commentary: sourceCommentary,
        });
      }

      // All delivery facts have been validated.
      // Only now are database writes permitted.

      if (!dryRun) {
        for (const update of updates) {
          await tx.scriptBall.update({
            where: {
              matchId_position: {
                matchId: MATCH_ID,
                position: update.position,
              },
            },
            data: {
              commentary: update.commentary,
            },
          });
        }
      }

      return {
        validated: existing.length,
        unchanged,
        pending,
        updated: dryRun ? 0 : pending,
      };
    },
    {
      maxWait: 10000,
      timeout: 120000,
    }
  );

  console.log(
    `Database: ${local ? "LOCAL" : "NON-LOCAL"}`
  );

  console.log(
    `Mode: ${dryRun ? "DRY RUN" : "IMPORT"}`
  );

  console.table(result);
}

async function main() {
  const mode = process.argv[2];

  if (mode === "export") {
    await exportCache();
  } else if (mode === "import") {
    await importCache();
  } else {
    throw new Error(
      "Usage: transfer-commentary.ts export|import"
    );
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
