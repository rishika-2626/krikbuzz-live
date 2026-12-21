
import {
  loadMatchState,
  buildMatchSnapshot,
} from "./match.service.js";

import type {
  MatchState,
} from "./match.service.js";

import type {
  BallEvent,
} from "../types/ball.types.js";

import type {
  MatchSnapshot,
} from "../types/match.types.js";

const liveStates = new Map<string, MatchState>();

// --------------------------------------------------
// Initialize or rebuild state from PostgreSQL
// --------------------------------------------------

export async function initializeLiveState(
  matchId: string
): Promise<MatchSnapshot> {
  const state = await loadMatchState(matchId);

  if (!state) {
    throw new Error(
      `Cannot initialize live state: match ${matchId} not found`
    );
  }

  const snapshot = buildMatchSnapshot(state);

  liveStates.set(matchId, state);

  console.log(
    `[LiveState] Initialized match=${matchId}` +
      ` cycle=${state.cycle}` +
      ` lastSeq=${state.lastSeq}` +
      ` balls=${state.balls.length}`
  );

  return snapshot;
}

// --------------------------------------------------
// Recover from inconsistent state
// --------------------------------------------------

async function recoverLiveState(
  ball: BallEvent,
  reason: string
): Promise<MatchSnapshot> {
  console.warn(
    `[LiveState] Rebuilding match=${ball.matchId}` +
      ` seq=${ball.seq}: ${reason}`
  );

  const snapshot = await initializeLiveState(
    ball.matchId
  );

  if (
    snapshot.lastSeq !== ball.seq ||
    snapshot.cycle !== ball.cycle
  ) {
    throw new Error(
      `Recovered snapshot does not match committed ball: ` +
        `expected seq=${ball.seq}, ` +
        `received seq=${snapshot.lastSeq}`
    );
  }

  return snapshot;
}

// --------------------------------------------------
// Apply a successfully committed delivery
// --------------------------------------------------

export async function applyCommittedBall(
  ball: BallEvent
): Promise<MatchSnapshot> {
  const state = liveStates.get(ball.matchId);

  if (!state) {
    return recoverLiveState(
      ball,
      "State not initialized"
    );
  }

  // A delivery already represented by the state
  // must not be applied twice.
  if (
    ball.seq === state.lastSeq &&
    ball.cycle === state.cycle
  ) {
    return buildMatchSnapshot(state);
  }

  // Detect gaps or unexpected sequence changes.
  if (ball.seq !== state.lastSeq + 1) {
    return recoverLiveState(
      ball,
      `Expected seq=${state.lastSeq + 1}`
    );
  }

  let nextState: MatchState;

  if (ball.cycle === state.cycle) {
    // Continue the current match cycle.
    nextState = {
      ...state,
      lastSeq: ball.seq,
      balls: [...state.balls, ball],
    };
  } else if (
    ball.cycle === state.cycle + 1 &&
    ball.position === 0
  ) {
    // Start a fresh cycle and discard the previous
    // cycle's in-memory deliveries.
    nextState = {
      ...state,
      cycle: ball.cycle,
      lastSeq: ball.seq,
      balls: [ball],
    };

    console.log(
      `[LiveState] Started cycle=${ball.cycle}` +
        ` match=${ball.matchId}` +
        ` seq=${ball.seq}`
    );
  } else {
    return recoverLiveState(
      ball,
      `Unexpected cycle transition ` +
        `${state.cycle} -> ${ball.cycle}`
    );
  }

  // Build successfully before publishing new state.
  const snapshot = buildMatchSnapshot(nextState);

  liveStates.set(ball.matchId, nextState);

  return snapshot;
}

// --------------------------------------------------
// Inspect cached state
// --------------------------------------------------

export function getCachedMatchSnapshot(
  matchId: string
): MatchSnapshot | null {
  const state = liveStates.get(matchId);

  if (!state) {
    return null;
  }

  return buildMatchSnapshot(state);
}

// --------------------------------------------------
// Clear state during shutdown or testing
// --------------------------------------------------

export function clearLiveState(
  matchId?: string
): void {
  if (matchId !== undefined) {
    liveStates.delete(matchId);
    return;
  }

  liveStates.clear();
}
