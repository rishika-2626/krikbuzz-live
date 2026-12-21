import { performance } from "node:perf_hooks";

import { tick } from "./simulation.service.js";
import type { BallEvent } from "../types/ball.types.js";

const TICK_INTERVAL_MS = 2000;

export interface TickTiming {
  tickStartedAt: number;
  committedAt: number;
  transactionMs: number;
}

let running = false;

let timer: ReturnType<typeof setTimeout> | undefined;

let inFlight: Promise<void> | undefined;

export function startSimulator(
  onBall: (
    ball: BallEvent,
    timing: TickTiming
  ) => void | Promise<void>
) {
  if (running) return;

  running = true;

  async function runTick() {
    const started = performance.now();
    const tickStartedAt = Date.now();

    try {
      const ball = await tick("demo");

      const committedAt = Date.now();

      const transactionMs =
        performance.now() - started;

      await onBall(ball, {
        tickStartedAt,
        committedAt,
        transactionMs,
      });
    } catch (error) {
      console.error("[Simulator] Tick failed:", error);
    } finally {
      const elapsed = performance.now() - started;

      if (running) {
        timer = setTimeout(
          launchTick,
          Math.max(0, TICK_INTERVAL_MS - elapsed)
        );
      }
    }
  }

  function launchTick() {
    if (!running) return;

    inFlight = runTick();
  }

  launchTick();
}

export async function stopSimulator() {
  running = false;

  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }

  await inFlight;
}