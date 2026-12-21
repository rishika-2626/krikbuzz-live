import { tick } from "./simulation.service.js";
import type { BallEvent } from "../types/ball.types.js";

const TICK_INTERVAL_MS = 2000;

let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight: Promise<void> | undefined;

export function startSimulator(
  onBall: (ball: BallEvent) => void | Promise<void>
): void {
  if (running) {
    return;
  }

  running = true;

  async function runTick(): Promise<void> {
    if (!running) {
      return;
    }

    const startedAt = Date.now();

    try {
      const ball = await tick("demo");

      // The database transaction has committed.
      await onBall(ball);
    } catch (error) {
      console.error("Simulation tick failed:", error);
    } finally {
      if (running) {
        const elapsed = Date.now() - startedAt;

        timer = setTimeout(
          launchTick,
          Math.max(0, TICK_INTERVAL_MS - elapsed)
        );
      }
    }
  }

  function launchTick(): void {
    inFlight = runTick();
  }

  console.log("Demo simulator started");
  launchTick();
}

export async function stopSimulator(): Promise<void> {
  running = false;

  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }

  await inFlight;

  console.log("Demo simulator stopped");
}