import { describe, expect, it, beforeAll, afterAll } from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";
import { seedDemoMatch } from "../services/match-seed.service.js";

beforeAll(async () => {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.hostname !== "localhost" ||
    databaseUrl.port !== "5433" ||
    databaseUrl.pathname !== "/krikbuzz_dev"
  ) {
    throw new Error("Integration tests require the local Docker database");
  }

  await prisma.$connect();
  await seedDemoMatch();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/matches", () => {
  it("returns a list of matches", async () => {
    const res = await request(app).get("/api/matches");

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.matches)).toBe(true);
  });

  it("includes the demo match", async () => {
    const res = await request(app).get("/api/matches");

    const demo = res.body.matches.find(
      (match: { id: string }) => match.id === "demo"
    );

    expect(demo).toBeDefined();

    expect(demo).toMatchObject({
      id: "demo",
      teamA: "Mumbai Mavericks",
      teamB: "Chennai Titans",
    });

    expect(demo.scores).toHaveLength(2);
  });
});

describe("GET /api/matches/:id", () => {
  it("returns the demo match snapshot", async () => {
    const res = await request(app).get("/api/matches/demo");

    expect(res.status).toBe(200);
    expect(res.body.id).toBe("demo");
    expect(res.body.innings).toHaveLength(2);
    expect(res.body.lastSeq).toBeGreaterThanOrEqual(0);
    expect(res.body.cycle).toBeGreaterThanOrEqual(1);
  });

  it("returns 404 for an unknown match", async () => {
    const res = await request(app).get(
      "/api/matches/nonexistent-match"
    );

    expect(res.status).toBe(404);
  });

  it("returns valid team scores and player statistics", async () => {
    const res = await request(app).get("/api/matches/demo");

    expect(res.status).toBe(200);

    for (const innings of res.body.innings) {
      expect(innings.score.runs).toBeGreaterThanOrEqual(0);
      expect(innings.score.wickets).toBeGreaterThanOrEqual(0);
      expect(innings.score.wickets).toBeLessThanOrEqual(10);
      expect(innings.score.legalBalls).toBeLessThanOrEqual(120);

      expect(Array.isArray(innings.players.batting)).toBe(true);
      expect(Array.isArray(innings.players.bowling)).toBe(true);
    }
  });

  it("returns a consistent latest sequence", async () => {
    const res = await request(app).get("/api/matches/demo");

    expect(res.status).toBe(200);

    if (res.body.lastBall) {
      expect(res.body.lastBall.seq).toBe(res.body.lastSeq);
      expect(res.body.lastBall.cycle).toBe(res.body.cycle);
    } else {
      expect(res.body.lastSeq).toBe(0);
    }
  });

  it("limits recent deliveries to 12", async () => {
    const res = await request(app).get("/api/matches/demo");

    expect(res.status).toBe(200);
    expect(res.body.recentBalls.length).toBeLessThanOrEqual(12);

    for (const ball of res.body.recentBalls) {
      expect(ball.cycle).toBe(res.body.cycle);
      expect(ball.seq).toBeLessThanOrEqual(res.body.lastSeq);
    }
  });
});

describe("GET /api/matches/:id/balls", () => {
  it("returns deliveries in consecutive sequence order", async () => {
    const snapshot = await request(app).get("/api/matches/demo");

    expect(snapshot.status).toBe(200);

    const since = Math.max(0, snapshot.body.lastSeq - 10);

    const res = await request(app).get(
      `/api/matches/demo/balls?since=${since}`
    );

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.balls)).toBe(true);

    let expectedSeq = since + 1;

    for (const ball of res.body.balls) {
      expect(ball.type).toBe("ball");
      expect(ball.matchId).toBe("demo");
      expect(ball.seq).toBe(expectedSeq);

      expectedSeq++;
    }

    expect(res.body.balls.length).toBeGreaterThanOrEqual(
      snapshot.body.lastSeq - since
    );
  });

  it.each(["-1", "abc", "1.5", "2147483648"])(
    "rejects invalid sequence cursor %s",
    async (since) => {
      const res = await request(app).get(
        `/api/matches/demo/balls?since=${since}`
      );

      expect(res.status).toBe(400);
    }
  );

  it("returns 404 for an unknown match", async () => {
    const res = await request(app).get(
      "/api/matches/nonexistent-match/balls?since=0"
    );

    expect(res.status).toBe(404);
  });
});