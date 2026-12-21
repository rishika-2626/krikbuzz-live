
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  loadMatchState,
  buildMatchSnapshot,
} from "./match.service.js";

import type {
  MatchState,
} from "./match.service.js";

import {
  initializeLiveState,
  applyCommittedBall,
  getCachedMatchSnapshot,
  clearLiveState,
} from "./live-state.service.js";

import type {
  BallEvent,
} from "../types/ball.types.js";

vi.mock("./match.service.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("./match.service.js")
    >();

  return {
    ...actual,
    loadMatchState: vi.fn(),
  };
});

const mockLoadMatchState =
  vi.mocked(loadMatchState);

function makeBall(
  seq: number,
  overrides: Partial<BallEvent> = {}
): BallEvent {
  return {
    type: "ball",
    matchId: "demo",
    seq,
    cycle: 1,

    position: seq - 1,
    innings: 1,
    over: Math.floor((seq - 1) / 6),
    ball: (seq - 1) % 6,

    striker: "Arjun Sharma",
    nonStriker: "Rohan Mehta",
    bowler: "Ravi Kumar",

    batRuns: 0,
    extraRuns: 0,
    extraType: null,

    wicketType: null,
    playerOut: null,

    isFreeHit: false,
    commentary: null,

    createdAt: new Date(
      "2026-12-21T00:00:00Z"
    ).toISOString(),

    ...overrides,
  };
}

function makeState(
  balls: BallEvent[] = [],
  cycle = 1
): MatchState {
  return {
    id: "demo",
    teamA: "Mumbai Mavericks",
    teamB: "Chennai Titans",
    cycle,
    lastSeq: balls.at(-1)?.seq ?? 0,
    balls,
  };
}

describe("Live match state", () => {
  beforeEach(() => {
    clearLiveState();
    vi.resetAllMocks();
  });

  it("initializes an empty match", async () => {
    mockLoadMatchState.mockResolvedValue(
      makeState()
    );

    const snapshot =
      await initializeLiveState("demo");

    expect(snapshot.lastSeq).toBe(0);
    expect(snapshot.cycle).toBe(1);
    expect(snapshot.innings[0].score.runs).toBe(0);
    expect(snapshot.lastBall).toBeNull();
  });

  it("reconstructs persisted match progress", async () => {
    const balls = [
      makeBall(1, { batRuns: 4 }),
      makeBall(2, { batRuns: 6 }),
    ];

    mockLoadMatchState.mockResolvedValue(
      makeState(balls)
    );

    const snapshot =
      await initializeLiveState("demo");

    expect(snapshot.lastSeq).toBe(2);
    expect(snapshot.innings[0].score.runs).toBe(10);
    expect(snapshot.innings[0].score.legalBalls).toBe(2);
  });

  it("applies a committed ball without querying the database again", async () => {
    mockLoadMatchState.mockResolvedValue(
      makeState()
    );

    await initializeLiveState("demo");

    const snapshot = await applyCommittedBall(
      makeBall(1, { batRuns: 4 })
    );

    expect(snapshot.lastSeq).toBe(1);
    expect(snapshot.innings[0].score.runs).toBe(4);

    expect(mockLoadMatchState)
      .toHaveBeenCalledTimes(1);
  });

  it("does not apply the same delivery twice", async () => {
    mockLoadMatchState.mockResolvedValue(
      makeState()
    );

    await initializeLiveState("demo");

    const ball = makeBall(1, {
      batRuns: 6,
    });

    await applyCommittedBall(ball);

    const snapshot =
      await applyCommittedBall(ball);

    expect(snapshot.lastSeq).toBe(1);
    expect(snapshot.innings[0].score.runs).toBe(6);
    expect(snapshot.innings[0].score.legalBalls).toBe(1);
  });

  it("handles illegal deliveries correctly", async () => {
    mockLoadMatchState.mockResolvedValue(
      makeState()
    );

    await initializeLiveState("demo");

    await applyCommittedBall(
      makeBall(1, {
        extraType: "WIDE",
        extraRuns: 1,
      })
    );

    const snapshot = await applyCommittedBall(
      makeBall(2, {
        ball: 0,
        batRuns: 4,
      })
    );

    expect(snapshot.innings[0].score.runs).toBe(5);
    expect(snapshot.innings[0].score.legalBalls).toBe(1);
    expect(snapshot.innings[0].score.totalDeliveries).toBe(2);
  });

  it("handles wickets and player statistics", async () => {
    mockLoadMatchState.mockResolvedValue(
      makeState()
    );

    await initializeLiveState("demo");

    const snapshot = await applyCommittedBall(
      makeBall(1, {
        wicketType: "BOWLED",
        playerOut: "Arjun Sharma",
      })
    );

    expect(snapshot.innings[0].score.wickets).toBe(1);

    const batter =
      snapshot.innings[0].players.batting.find(
        (player) =>
          player.player === "Arjun Sharma"
      );

    expect(batter?.isOut).toBe(true);
  });

  it("rebuilds state when a sequence gap is detected", async () => {
    const first = makeBall(1, {
      batRuns: 4,
    });

    const second = makeBall(2, {
      batRuns: 6,
    });

    const third = makeBall(3, {
      batRuns: 2,
    });

    mockLoadMatchState
      .mockResolvedValueOnce(
        makeState([first])
      )
      .mockResolvedValueOnce(
        makeState([first, second, third])
      );

    await initializeLiveState("demo");

    const snapshot =
      await applyCommittedBall(third);

    expect(snapshot.lastSeq).toBe(3);
    expect(snapshot.innings[0].score.runs).toBe(12);

    expect(mockLoadMatchState)
      .toHaveBeenCalledTimes(2);
  });

  it("recovers when the cache is missing", async () => {
    const ball = makeBall(1, {
      batRuns: 4,
    });

    mockLoadMatchState.mockResolvedValue(
      makeState([ball])
    );

    const snapshot =
      await applyCommittedBall(ball);

    expect(snapshot.lastSeq).toBe(1);
    expect(snapshot.innings[0].score.runs).toBe(4);
  });

  it("clears previous deliveries on a cycle transition", async () => {
    const previousBall = makeBall(245, {
      position: 244,
      batRuns: 6,
      cycle: 1,
    });

    mockLoadMatchState.mockResolvedValue(
      makeState([previousBall])
    );

    await initializeLiveState("demo");

    const nextBall = makeBall(246, {
      cycle: 2,
      position: 0,
      innings: 1,
      over: 0,
      ball: 0,
      batRuns: 2,
    });

    const snapshot =
      await applyCommittedBall(nextBall);

    expect(snapshot.cycle).toBe(2);
    expect(snapshot.lastSeq).toBe(246);
    expect(snapshot.innings[0].score.runs).toBe(2);
    expect(snapshot.recentBalls).toHaveLength(1);

    expect(mockLoadMatchState)
      .toHaveBeenCalledTimes(1);
  });

  it("rejects recovery when the database cursor does not match", async () => {
    mockLoadMatchState.mockResolvedValue(
      makeState([makeBall(1)])
    );

    await expect(
      applyCommittedBall(makeBall(3))
    ).rejects.toThrow(
      "Recovered snapshot does not match committed ball"
    );
  });

  it("produces the same snapshot as the authoritative builder", async () => {
    const balls = [
      makeBall(1, { batRuns: 4 }),
      makeBall(2, { batRuns: 6 }),
      makeBall(3, { batRuns: 0 }),
      makeBall(4, { batRuns: 2 }),
    ];

    mockLoadMatchState.mockResolvedValue(
      makeState()
    );

    await initializeLiveState("demo");

    for (const ball of balls) {
      await applyCommittedBall(ball);
    }

    const cached =
      getCachedMatchSnapshot("demo");

    const authoritative =
      buildMatchSnapshot(makeState(balls));

    expect(cached).toEqual(authoritative);
  });

  it("reconstructs identical state after a simulated restart", async () => {
    const balls = [
      makeBall(1, { batRuns: 4 }),
      makeBall(2, { batRuns: 6 }),
    ];

    mockLoadMatchState
      .mockResolvedValueOnce(makeState())
      .mockResolvedValueOnce(makeState(balls));

    await initializeLiveState("demo");

    for (const ball of balls) {
      await applyCommittedBall(ball);
    }

    const beforeRestart =
      getCachedMatchSnapshot("demo");

    clearLiveState();

    expect(
      getCachedMatchSnapshot("demo")
    ).toBeNull();

    const afterRestart =
      await initializeLiveState("demo");

    expect(afterRestart).toEqual(beforeRestart);
  });

  it("rejects initialization of a nonexistent match", async () => {
    mockLoadMatchState.mockResolvedValue(null);

    await expect(
      initializeLiveState("unknown")
    ).rejects.toThrow("not found");
  });
});
