import { prisma } from "../lib/prisma.js";
import { tick } from "../services/simulation.service.js";

async function main() {
  try {
    for (let i = 0; i < 3; i++) {
      const ball = await tick("demo");

      console.log(JSON.stringify(ball, null, 2));
    }
  } catch (error) {
    console.error("Tick failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();