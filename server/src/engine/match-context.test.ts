
import { describe, it, expect } from "vitest";

import { buildMatchContext } from "./match-context.js";
import { generateMatchScript } from "./script-generator.js";

import {
  buildMatchSnapshot,
  type MatchState,
} from "../services/match.service.js";

import type { BallEvent } from "../types/ball.types.js";

const script = generateMatchScript(42);

function createSnapshot(
  deliveryCount: number,
  cycle = 1
) {
  const balls: BallEvent[] = script.deliveries
    .slice(0, deliveryCount)
    .map((delivery, index) => ({
      ...delivery,
      type: "ball",
      matchId: "demo",
      seq:
        (cycle - 1) * script.deliveries.length +
        index + 1,
      cycle,
      commentary: "Test commentary",
      createdAt: new Date(
        1700000000000 + index * 2000
      ).toISOString(),
    }));

  const state: MatchState = {
    id: "demo",
    teamA: script.teamA,
    teamB: script.teamB,
    cycle,
    lastSeq:
      balls[balls.length - 1]?.seq ??
      (cycle - 1) * script.deliveries.length,
    balls,
  };

  return buildMatchSnapshot(state);
}

describe("buildMatchContext", () => {
  it("includes correct match identity and metadata", () => {
    const snapshot = createSnapshot(20, 3);
    const context = buildMatchContext(snapshot);

    expect(context.match).toEqual({
      id: "demo",
      format: "T20",
      simulated: true,
      teamA: script.teamA,
      teamB: script.teamB,
      cycle: 3,
      asOfSequence: snapshot.lastSeq,
      status: snapshot.status,
      currentInnings: snapshot.currentInnings,
    });
  });

  it("handles a match before its first delivery", () => {
    const context = buildMatchContext(
      createSnapshot(0)
    );

    expect(context.batting).toEqual([]);
    expect(context.bowling).toEqual([]);
    expect(context.recentDeliveries).toEqual([]);
    expect(context.lastDelivery).toBeNull();
    expect(context.result).toBeNull();
    expect(context.chase).toBeNull();

    expect(context.leaders).toEqual({
      topScorers: [],
      topWicketTakers: [],
      mostFours: [],
      mostSixes: [],
    });
  });

  it("preserves authoritative innings scores", () => {
    const snapshot = createSnapshot(50);
    const context = buildMatchContext(snapshot);

    for (const innings of snapshot.innings) {
      const actual = context.innings.find(
        (entry) => entry.innings === innings.innings
      );

      expect(actual).toMatchObject({
        ...innings.score,
        battingTeam: innings.battingTeam,
        bowlingTeam: innings.bowlingTeam,
        isComplete: innings.isComplete,
      });
    }
  });

  it("assigns batters to their batting team", () => {
    const snapshot = createSnapshot(
      script.deliveries.length
    );

    const context = buildMatchContext(snapshot);

    for (const innings of snapshot.innings) {
      for (const batter of innings.players.batting) {
        expect(context.batting).toContainEqual({
          ...batter,
          team: innings.battingTeam,
        });
      }
    }
  });

  it("assigns bowlers to their bowling team", () => {
    const snapshot = createSnapshot(
      script.deliveries.length
    );

    const context = buildMatchContext(snapshot);

    for (const innings of snapshot.innings) {
      for (const bowler of innings.players.bowling) {
        expect(context.bowling).toContainEqual({
          ...bowler,
          team: innings.bowlingTeam,
        });
      }
    }
  });

  it("calculates the highest run scorer", () => {
    const context = buildMatchContext(
      createSnapshot(script.deliveries.length)
    );

    const highest = Math.max(
      ...context.batting.map((player) => player.runs)
    );

    expect(
      context.leaders.topScorers.length
    ).toBeGreaterThan(0);

    for (const leader of context.leaders.topScorers) {
      expect(leader.value).toBe(highest);
    }
  });

  it("preserves tied top scorers", () => {
    const snapshot = createSnapshot(
      script.deliveries.length
    );

    const batters = snapshot.innings.flatMap(
      (innings) => innings.players.batting
    );

    for (const batter of batters) {
      batter.runs = 0;
    }

    batters[0].runs = 75;
    batters[1].runs = 75;

    const context = buildMatchContext(snapshot);

    expect(context.leaders.topScorers).toHaveLength(2);

    expect(
      context.leaders.topScorers.map(
        (leader) => leader.player
      )
    ).toEqual([
      batters[0].player,
      batters[1].player,
    ]);

    expect(
      context.leaders.topScorers.every(
        (leader) => leader.value === 75
      )
    ).toBe(true);
  });

  it("preserves tied wicket takers", () => {
    const snapshot = createSnapshot(
      script.deliveries.length
    );

    const bowlers = snapshot.innings.flatMap(
      (innings) => innings.players.bowling
    );

    for (const bowler of bowlers) {
      bowler.wickets = 0;
    }

    bowlers[0].wickets = 3;
    bowlers[1].wickets = 3;

    const context = buildMatchContext(snapshot);

    expect(
      context.leaders.topWicketTakers
    ).toHaveLength(2);

    expect(
      context.leaders.topWicketTakers.every(
        (leader) => leader.value === 3
      )
    ).toBe(true);
  });

  it("does not identify zero-value leaders", () => {
    const snapshot = createSnapshot(10);

    for (const innings of snapshot.innings) {
      for (const batter of innings.players.batting) {
        batter.runs = 0;
        batter.fours = 0;
        batter.sixes = 0;
      }

      for (const bowler of innings.players.bowling) {
        bowler.wickets = 0;
      }
    }

    const context = buildMatchContext(snapshot);

    expect(context.leaders).toEqual({
      topScorers: [],
      topWicketTakers: [],
      mostFours: [],
      mostSixes: [],
    });
  });

  it("calculates boundary leaders", () => {
    const context = buildMatchContext(
      createSnapshot(script.deliveries.length)
    );

    const maxFours = Math.max(
      ...context.batting.map((player) => player.fours)
    );

    const maxSixes = Math.max(
      ...context.batting.map((player) => player.sixes)
    );

    expect(context.leaders.mostFours).toHaveLength(
      context.batting.filter(
        (player) => player.fours === maxFours
      ).length
    );

    expect(context.leaders.mostSixes).toHaveLength(
      context.batting.filter(
        (player) => player.sixes === maxSixes
      ).length
    );

    for (const leader of context.leaders.mostFours) {
      expect(leader.value).toBe(maxFours);
    }

    for (const leader of context.leaders.mostSixes) {
      expect(leader.value).toBe(maxSixes);
    }
  });

  it("preserves chase requirements", () => {
    const firstInningsCount =
      script.deliveries.filter(
        (delivery) => delivery.innings === 1
      ).length;

    const snapshot = createSnapshot(
      firstInningsCount + 10
    );

    const context = buildMatchContext(snapshot);

    expect(context.chase).not.toBeNull();
    expect(context.chase).toEqual(snapshot.chase);
    expect(context.match.currentInnings).toBe(2);
  });

  it("preserves the completed match result", () => {
    const snapshot = createSnapshot(
      script.deliveries.length
    );

    const context = buildMatchContext(snapshot);

    expect(context.match.status).toBe("COMPLETED");
    expect(context.result).not.toBeNull();
    expect(context.result).toEqual(snapshot.result);
  });

  it("includes only the latest 12 recorded deliveries", () => {
    const snapshot = createSnapshot(50);
    const context = buildMatchContext(snapshot);

    expect(context.recentDeliveries).toHaveLength(12);

    expect(
      context.recentDeliveries.map((ball) => ball.seq)
    ).toEqual(
      Array.from({ length: 12 }, (_, i) => 39 + i)
    );
  });

  it("does not include future deliveries", () => {
    for (const count of [1, 5, 20, 100, 150]) {
      const snapshot = createSnapshot(count);
      const context = buildMatchContext(snapshot);

      for (const ball of context.recentDeliveries) {
        expect(ball.seq).toBeLessThanOrEqual(
          context.match.asOfSequence
        );
      }

      expect(context.lastDelivery?.seq).toBe(count);

      const totalRuns = context.innings.reduce(
        (sum, innings) => sum + innings.runs,
        0
      );

      const recordedRuns = script.deliveries
        .slice(0, count)
        .reduce(
          (sum, ball) =>
            sum + ball.batRuns + ball.extraRuns,
          0
        );

      expect(totalRuns).toBe(recordedRuns);
    }
  });

  it("preserves raw last-delivery facts", () => {
    const snapshot = createSnapshot(30);
    const context = buildMatchContext(snapshot);

    expect(context.lastDelivery).toMatchObject({
      seq: snapshot.lastBall?.seq,
      striker: snapshot.lastBall?.striker,
      bowler: snapshot.lastBall?.bowler,
      batRuns: snapshot.lastBall?.batRuns,
      extraRuns: snapshot.lastBall?.extraRuns,
      wicketType: snapshot.lastBall?.wicketType,
    });
  });

  it("excludes commentary and transport metadata", () => {
    const context = buildMatchContext(
      createSnapshot(30)
    );

    const serialized = JSON.stringify(context);

    expect(serialized).not.toContain("Test commentary");
    expect(serialized).not.toContain('"commentary"');
    expect(serialized).not.toContain('"timing"');
    expect(serialized).not.toContain('"scriptIndex"');
    expect(serialized).not.toContain('"nextSeq"');
    expect(serialized).not.toContain('"createdAt"');
  });

  it("does not mutate the original match snapshot", () => {
    const snapshot = createSnapshot(100);
    const original = JSON.stringify(snapshot);

    buildMatchContext(snapshot);

    expect(JSON.stringify(snapshot)).toBe(original);
  });
});
