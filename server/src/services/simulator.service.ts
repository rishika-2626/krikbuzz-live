
import { performance } from "node:perf_hooks";

import { tick } from "./simulation.service.js";
import type { BallEvent } from "../types/ball.types.js";

const TICK_INTERVAL_MS = 2000;

export interface TickTiming {
  tickStartedAt: number;
  committedAt: number;
  transactionMs: number;
}

type BallHandler = (
  ball: BallEvent,
  timing: TickTiming
) => void | Promise<void>;

let running = false;

let timer: ReturnType<typeof setTimeout> | undefined;

let ballHandler: BallHandler | null = null;

let executionQueue: Promise<void> = Promise.resolve();

let manualPending = false;

function enqueueTick(
  matchId: string
): Promise<BallEvent> {
  const task = executionQueue.then(async () => {
    const handler = ballHandler;

    if (!running || !handler) {
      throw new Error("Simulator is not running");
    }

    const started = performance.now();
    const tickStartedAt = Date.now();

    const ball = await tick(matchId);

    const committedAt = Date.now();
    const transactionMs =
      performance.now() - started;

    await handler(ball, {
      tickStartedAt,
      committedAt,
      transactionMs,
    });

    return ball;
  });

  // A failed tick must not break the entire queue.
  executionQueue = task.then(
    () => undefined,
    () => undefined
  );

  return task;
}

export function startSimulator(
  onBall: BallHandler
): void {
  if (running) {
    return;
  }

  running = true;
  ballHandler = onBall;

  async function runTick() {
    if (!running) {
      return;
    }

    const started = performance.now();

    try {
      await enqueueTick("demo");
    } catch (error) {
      console.error(
        "[Simulator] Tick failed:",
        error
      );
    } finally {
      if (running) {
        const elapsed =
          performance.now() - started;

        timer = setTimeout(
          () => void runTick(),
          Math.max(
            0,
            TICK_INTERVAL_MS - elapsed
          )
        );
      }
    }
  }

  void runTick();
}

export class SimulatorError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "SimulatorError";
  }
}

export async function simulateNextBall(
  matchId: string
): Promise<BallEvent> {
  if (matchId !== "demo") {
    throw new SimulatorError(
      "Match not found",
      404
    );
  }

  if (!running || !ballHandler) {
    throw new SimulatorError(
      "Simulator is unavailable",
      503
    );
  }

  if (manualPending) {
    throw new SimulatorError(
      "A manual simulation is already in progress",
      409
    );
  }

  manualPending = true;

  try {
    return await enqueueTick(matchId);
  } finally {
    manualPending = false;
  }
}

export async function stopSimulator(): Promise<void> {
  running = false;

  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }

  await executionQueue;

  ballHandler = null;
}
