import { prisma } from "../lib/prisma.js";
import { seedDemoMatch } from "../services/match-seed.service.js";

async function main() {
  try {
    const result = await seedDemoMatch();

    if (result.created) {
      console.log("Demo match created successfully");
    } else {
      console.log("Demo match already exists");
    }

    console.log("Match ID:", result.matchId);
    console.log("Scripted deliveries:", result.deliveries);
  } catch (error) {
    console.error("Failed to seed demo match:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();