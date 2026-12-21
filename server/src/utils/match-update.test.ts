
import { describe, expect, it } from "vitest";

import { generateMatchScript } from "../engine/script-generator.js";

import { buildMatchSnapshot } from "../services/match.service.js";

import type { MatchState } from "../services/match.service.js";

import type { BallEvent } from "../types/ball.types.js";

import type { LiveBallEvent } from "../types/live.types.js";

import { buildMatchUpdate } from "./match-update.js";

import { applyMatchUpdate } from "../../../client/src/utils/match-update.js";

// --------------------------------------------------
// Test fixtures
// --------------------------------------------------

const script = generateMatchScript(42);

function makeBall(
  position: number,
  cycle = 1
): BallEvent {
  return {
    ...script.deliveries[position],

    type: "ball",
    matchId: script.matchId,

    seq:
      (cycle - 1) * script.deliveries.length +
      position +
      1,

    cycle,

    commentary: null,

    createdAt: "2026-12-21T00:00:00.000Z",
  };
}

function makeState(
  balls: BallEvent[] = [],
  cycle = 1
): MatchState {
  return {
    id: script.matchId,

    teamA: script.teamA,
    teamB: script.teamB,

    cycle,

    lastSeq: balls.at(-1)?.seq ?? 0,

    balls,
  };
}

function makeEvent(
  previous: MatchState,
  current: MatchState
): LiveBallEvent {
  const ball = current.balls.at(-1);

  if (!ball) {
    throw new Error("Missing delivery");
  }

  return {
    ...ball,

    update: buildMatchUpdate(
      buildMatchSnapshot(previous),
      buildMatchSnapshot(current)
    ),
  };
}

// --------------------------------------------------
// Compact update tests
// --------------------------------------------------

describe("Compact match updates", () => {
  it("reconstructs the first delivery correctly", () => {
    const previous = makeState();

    const current = makeState([
      makeBall(0),
    ]);

    const event = makeEvent(
      previous,
      current
    );

    const reconstructed = applyMatchUpdate(
      buildMatchSnapshot(previous),
      event
    );

    expect(reconstructed).toEqual(
      buildMatchSnapshot(current)
    );
  });

  it("does not include unchanged player records", () => {
    const state = makeState([
      makeBall(0),
      makeBall(1),
    ]);

    const snapshot =
      buildMatchSnapshot(state);

    const update = buildMatchUpdate(
      snapshot,
      snapshot
    );

    for (const innings of update.innings) {
      expect(innings.players.batting)
        .toHaveLength(0);

      expect(innings.players.bowling)
        .toHaveLength(0);
    }
  });

  it("includes all current player records without a previous snapshot", () => {
    const snapshot = buildMatchSnapshot(
      makeState([
        makeBall(0),
        makeBall(1),
      ])
    );

    const update = buildMatchUpdate(
      null,
      snapshot
    );

    for (const innings of update.innings) {
      const original =
        snapshot.innings.find(
          (item) =>
            item.innings === innings.innings
        );

      expect(innings.players).toEqual(
        original?.players
      );
    }
  });

  it("does not transmit redundant snapshot fields", () => {
    const event = makeEvent(
      makeState(),
      makeState([makeBall(0)])
    );

    expect(event).not.toHaveProperty(
      "snapshot"
    );

    expect(event.update).not.toHaveProperty(
      "recentBalls"
    );

    expect(event.update).not.toHaveProperty(
      "lastBall"
    );

    expect(event.update).not.toHaveProperty(
      "teamA"
    );

    expect(event.update).not.toHaveProperty(
      "teamB"
    );
  });

  it("ignores duplicate deliveries", () => {
    const previous = makeState();

    const current = makeState([
      makeBall(0),
    ]);

    const event = makeEvent(
      previous,
      current
    );

    const snapshot = applyMatchUpdate(
      buildMatchSnapshot(previous),
      event
    );

    const duplicate = applyMatchUpdate(
      snapshot,
      event
    );

    expect(duplicate).toBe(snapshot);
  });

  it("rejects a sequence gap", () => {
    const first = makeBall(0);
    const second = makeBall(1);

    const event = makeEvent(
      makeState([first]),
      makeState([first, second])
    );

    expect(() =>
      applyMatchUpdate(
        buildMatchSnapshot(makeState()),
        event
      )
    ).toThrow("sequence gap");
  });

  it("rejects an invalid match identity", () => {
    const event = makeEvent(
      makeState(),
      makeState([makeBall(0)])
    );

    event.update.id = "invalid-match";

    expect(() =>
      applyMatchUpdate(
        buildMatchSnapshot(makeState()),
        event
      )
    ).toThrow("Invalid match update identity");
  });

  it("rejects inconsistent update sequences", () => {
    const event = makeEvent(
      makeState(),
      makeState([makeBall(0)])
    );

    event.update.lastSeq += 1;

    expect(() =>
      applyMatchUpdate(
        buildMatchSnapshot(makeState()),
        event
      )
    ).toThrow("Invalid match update identity");
  });

  it("preserves the first innings during the second innings", () => {
    const firstInningsLength =
      script.deliveries.filter(
        (ball) => ball.innings === 1
      ).length;

    const firstInningsBalls = Array.from(
      { length: firstInningsLength },
      (_, position) => makeBall(position)
    );

    const previous = makeState(
      firstInningsBalls
    );

    const current = makeState([
      ...firstInningsBalls,
      makeBall(firstInningsLength),
    ]);

    const previousSnapshot =
      buildMatchSnapshot(previous);

    const event = makeEvent(
      previous,
      current
    );

    const reconstructed = applyMatchUpdate(
      previousSnapshot,
      event
    );

    expect(reconstructed.innings[0])
      .toEqual(previousSnapshot.innings[0]);

    expect(reconstructed.currentInnings)
      .toBe(2);

    expect(reconstructed).toEqual(
      buildMatchSnapshot(current)
    );
  });

  it("clears previous statistics on a cycle transition", () => {
    const previous = makeState(
      script.deliveries.map(
        (_, position) => makeBall(position)
      )
    );

    const current = makeState(
      [makeBall(0, 2)],
      2
    );

    const event = makeEvent(
      previous,
      current
    );

    const reconstructed = applyMatchUpdate(
      buildMatchSnapshot(previous),
      event
    );

    expect(reconstructed.cycle).toBe(2);

    expect(reconstructed.recentBalls)
      .toHaveLength(1);

    expect(reconstructed.result).toBeNull();

    expect(reconstructed).toEqual(
      buildMatchSnapshot(current)
    );
  });

  it("reconstructs two complete match cycles", () => {
    let previousSnapshot =
      buildMatchSnapshot(makeState());

    let reconstructed = previousSnapshot;

    for (let cycle = 1; cycle <= 2; cycle++) {
      const balls: BallEvent[] = [];

      for (
        let position = 0;
        position < script.deliveries.length;
        position++
      ) {
        const ball = makeBall(
          position,
          cycle
        );

        balls.push(ball);

        const authoritative =
          buildMatchSnapshot(
            makeState([...balls], cycle)
          );

        const event: LiveBallEvent = {
          ...ball,

          update: buildMatchUpdate(
            previousSnapshot,
            authoritative
          ),
        };

        // Simulate actual JSON transmission.
        const transmittedEvent =
          JSON.parse(
            JSON.stringify(event)
          ) as LiveBallEvent;

        reconstructed = applyMatchUpdate(
          reconstructed,
          transmittedEvent
        );

        expect(
          reconstructed,
          `Mismatch at cycle=${cycle}, seq=${ball.seq}`
        ).toEqual(authoritative);

        expect(
          reconstructed.recentBalls.length
        ).toBeLessThanOrEqual(12);

        previousSnapshot = authoritative;
      }

      expect(reconstructed.status)
        .toBe("COMPLETED");

      expect(reconstructed.result)
        .toEqual(script.result);
    }
  });

  it("reconstructs state after a missing update and REST recovery", () => {
    const first = makeBall(0);
    const second = makeBall(1);
    const third = makeBall(2);

    const initial = makeState([first]);

    const recovered = makeState([
      first,
      second,
    ]);

    const current = makeState([
      first,
      second,
      third,
    ]);

    const event = makeEvent(
      recovered,
      current
    );

    // Applying delivery 3 directly to state 1
    // must fail.
    expect(() =>
      applyMatchUpdate(
        buildMatchSnapshot(initial),
        event
      )
    ).toThrow("sequence gap");

    // REST supplies state through delivery 2.
    // The buffered delivery can now be applied.
    const reconstructed = applyMatchUpdate(
      buildMatchSnapshot(recovered),
      event
    );

    expect(reconstructed).toEqual(
      buildMatchSnapshot(current)
    );
  });

  it("reduces average serialized payload size", () => {
    const balls: BallEvent[] = [];

    let previousSnapshot =
      buildMatchSnapshot(makeState());

    let fullBytes = 0;
    let compactBytes = 0;

    for (
      let position = 0;
      position < script.deliveries.length;
      position++
    ) {
      const ball = makeBall(position);

      balls.push(ball);

      const snapshot =
        buildMatchSnapshot(
          makeState([...balls])
        );

      const fullEvent = {
        ...ball,
        snapshot,
      };

      const compactEvent = {
        ...ball,

        update: buildMatchUpdate(
          previousSnapshot,
          snapshot
        ),
      };

      fullBytes += Buffer.byteLength(
        JSON.stringify(fullEvent),
        "utf8"
      );

      compactBytes += Buffer.byteLength(
        JSON.stringify(compactEvent),
        "utf8"
      );

      previousSnapshot = snapshot;
    }

    const count = script.deliveries.length;

    const reduction =
      (1 - compactBytes / fullBytes) * 100;

    console.table({
      "Deliveries": count,

      "Average full payload (KiB)":
        (fullBytes / count / 1024).toFixed(2),

      "Average compact payload (KiB)":
        (compactBytes / count / 1024).toFixed(2),

      "Payload reduction (%)":
        reduction.toFixed(2),
    });

    // Require at least a 50% reduction.
    expect(compactBytes)
      .toBeLessThan(fullBytes * 0.5);
  });
});
