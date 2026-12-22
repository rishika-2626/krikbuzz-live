
import "dotenv/config";

import { prisma } from "../lib/prisma.js";

import {
  getMatchSnapshot,
} from "../services/match.service.js";

import {
  buildMatchContext,
} from "../engine/match-context.js";

async function main() {
  const snapshot = await getMatchSnapshot("demo");

  if (!snapshot) {
    throw new Error("Demo match not found");
  }

  const context = buildMatchContext(snapshot);

  console.log(
    JSON.stringify(context, null, 2)
  );

  const compact = JSON.stringify(context);

  console.log("\n=== Context Statistics ===");

  console.table({
    "Match cycle": context.match.cycle,
    "Sequence": context.match.asOfSequence,
    "Batters": context.batting.length,
    "Bowlers": context.bowling.length,
    "Recent deliveries":
      context.recentDeliveries.length,
    "Context size (KiB)": Number(
      (Buffer.byteLength(compact) / 1024)
        .toFixed(2)
    ),
    "Approximate tokens (rough estimate)":
      Math.ceil(compact.length / 4),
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
