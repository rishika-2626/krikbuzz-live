
import {
  beforeAll,
  afterAll,
  describe,
  it,
  expect,
} from "vitest";

import { randomUUID } from "node:crypto";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";
import { generateToken } from "../utils/jwt.js";
import { tick } from "../services/simulation.service.js";
import {
  generateMatchScript,
} from "../engine/script-generator.js";
import {
  voidRemainingPredictions,
} from "../services/prediction-settlement.service.js";
const matchId = `prediction-test-${randomUUID()}`;

let fanId: string;
let adminId: string;

let fanToken: string;
let adminToken: string;

const endpoint =
  `/api/matches/${matchId}/predictions`;

beforeAll(async () => {
  // Prevent accidental production database tests.
  const url = new URL(
    process.env.DATABASE_URL ?? ""
  );

  if (
    url.hostname !== "localhost" ||
    url.port !== "5433" ||
    url.pathname !== "/krikbuzz_dev"
  ) {
    throw new Error(
      "Integration tests require local test database"
    );
  }

  await prisma.$connect();

  const fan = await prisma.user.create({
    data: {
      email: `${randomUUID()}@test.example`,
      name: "Prediction Test Fan",
      passwordHash: "unused-test-hash",
      role: "FAN",
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: `${randomUUID()}@test.example`,
      name: "Prediction Test Admin",
      passwordHash: "unused-test-hash",
      role: "ADMIN",
    },
  });

  fanId = fan.id;
  adminId = admin.id;

  fanToken = generateToken({
    userId: fanId,
    role: "FAN",
  });

  adminToken = generateToken({
    userId: adminId,
    role: "ADMIN",
  });

  const script = generateMatchScript(42);

  await prisma.match.create({
    data: {
      id: matchId,
      teamA: script.teamA,
      teamB: script.teamB,
    },
  });

  await prisma.scriptBall.createMany({
    data: script.deliveries.map((delivery) => ({
      ...delivery,
      matchId,
    })),
  });
});

afterAll(async () => {
  const url = new URL(
    process.env.DATABASE_URL ?? ""
  );

  if (
    url.hostname !== "localhost" ||
    url.port !== "5433" ||
    url.pathname !== "/krikbuzz_dev"
  ) {
    return;
  }

  try {
    await prisma.prediction.deleteMany({
      where: { matchId },
    });

    await prisma.ball.deleteMany({
      where: { matchId },
    });

    await prisma.scriptBall.deleteMany({
      where: { matchId },
    });

    await prisma.match.deleteMany({
      where: { id: matchId },
    });

    const userIds = [fanId, adminId].filter(
      (id): id is string => Boolean(id)
    );

    await prisma.user.deleteMany({
      where: {
        id: { in: userIds },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
});

describe("Prediction API", () => {
  const payload = {
    innings: 1,
    over: 0,
    bucket: "6-10",
  };

  it("rejects unauthenticated predictions", async () => {
    const response = await request(app)
      .post(endpoint)
      .send(payload);

    expect(response.status).toBe(401);
  });

  it("rejects admin predictions", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expect(response.status).toBe(403);
  });

  it("rejects invalid buckets", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        ...payload,
        bucket: "20+",
      });

    expect(response.status).toBe(400);
  });

  it("rejects invalid over numbers", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        ...payload,
        over: 20,
      });

    expect(response.status).toBe(400);
  });

  it("rejects predictions too far in advance", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        ...payload,
        over: 5,
      });

    expect(response.status).toBe(409);
  });

  it("allows only one concurrent prediction", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(endpoint)
          .set("Authorization", `Bearer ${fanToken}`)
          .send(payload)
      )
    );

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([
      201, 409, 409, 409, 409,
    ]);

    const count = await prisma.prediction.count({
      where: {
        matchId,
        userId: fanId,
        cycle: 1,
        innings: 1,
        over: 0,
      },
    });

    expect(count).toBe(1);
  });

  it("excludes pending predictions from leaderboard", async () => {
    const response = await request(app)
      .get(`/api/matches/${matchId}/leaderboard`);

    expect(response.status).toBe(200);
    expect(response.body.leaderboard).toEqual([]);
  });

  it("locks predictions after the first delivery", async () => {
    await tick(matchId);

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send(payload);

    expect(response.status).toBe(409);

    expect(response.body.error).toBe(
      "Predictions are locked for this over"
    );
  });

  it("settles predictions when the over ends", async () => {
    let completed = false;

    // Bounded loop to prevent hanging tests.
    for (let i = 0; i < 30; i++) {
      const cursor = await prisma.match.findUniqueOrThrow({
        where: { id: matchId },
      });

      const next = await prisma.scriptBall.findUniqueOrThrow({
        where: {
          matchId_position: {
            matchId,
            position: cursor.scriptIndex,
          },
        },
      });

      if (next.innings !== 1 || next.over !== 0) {
        completed = true;
        break;
      }

      await tick(matchId);
    }

    expect(completed).toBe(true);

    const prediction =
      await prisma.prediction.findFirstOrThrow({
        where: {
          matchId,
          userId: fanId,
          innings: 1,
          over: 0,
        },
      });

    const deliveries = await prisma.ball.findMany({
      where: {
        matchId,
        cycle: 1,
        scriptBall: {
          innings: 1,
          over: 0,
        },
      },
      include: {
        scriptBall: true,
      },
    });

    const actualRuns = deliveries.reduce(
      (sum, ball) =>
        sum +
        ball.scriptBall.batRuns +
        ball.scriptBall.extraRuns,
      0
    );

    const expectedPoints =
      actualRuns >= 6 && actualRuns <= 10
        ? 10
        : 3;

    expect(prediction.status).toBe("SETTLED");
    expect(prediction.actualRuns).toBe(actualRuns);
    expect(prediction.points).toBe(expectedPoints);
    expect(prediction.settledAt).not.toBeNull();
  });

  it("includes settled predictions in leaderboard", async () => {
    const response = await request(app)
      .get(`/api/matches/${matchId}/leaderboard`);

    expect(response.status).toBe(200);
    expect(response.body.leaderboard).toHaveLength(1);

    const entry = response.body.leaderboard[0];

    const prediction =
      await prisma.prediction.findFirstOrThrow({
        where: { matchId, userId: fanId },
      });

    expect(entry.rank).toBe(1);
    expect(entry.userId).toBe(fanId);
    expect(entry.points).toBe(prediction.points);
    expect(entry.totalPredictions).toBe(1);

    expect(entry.correctPredictions).toBe(
      prediction.points === 10 ? 1 : 0
    );

    expect(entry.accuracy).toBe(
      prediction.points === 10 ? 100 : 0
    );

    expect(entry).not.toHaveProperty("email");
    expect(entry).not.toHaveProperty("passwordHash");
  });


  it("handles prediction and delivery concurrency safely", async () => {
    const payload = {
      innings: 1,
      over: 1,
      bucket: "0-5",
    };

    const [response] = await Promise.all([
      request(app)
        .post(endpoint)
        .set("Authorization", `Bearer ${fanToken}`)
        .send(payload),

      tick(matchId),
    ]);

    expect([201, 409]).toContain(response.status);

    const count = await prisma.prediction.count({
      where: {
        matchId,
        userId: fanId,
        cycle: 1,
        innings: 1,
        over: 1,
      },
    });

    expect(count).toBe(
      response.status === 201 ? 1 : 0
    );

    const lateResponse = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send(payload);

    expect(lateResponse.status).toBe(409);
  });

  it("voids predictions for unplayed overs", async () => {
    // Insert a pending fixture directly to test
    // settlement of an over that will never be played.
    const finalDelivery =
      await prisma.scriptBall.findFirstOrThrow({
        where: { matchId },
        orderBy: { position: "desc" },
      });

    const unplayedOver = finalDelivery.over + 1;

    // Use an artificial future cycle so this test
    // does not depend on the generated match length.
    const fixtureCycle = 999;

    const prediction = await prisma.prediction.create({
      data: {
        matchId,
        userId: fanId,
        cycle: fixtureCycle,
        innings: 2,
        over: Math.min(unplayedOver, 19),
        bucket: "HIGH",
        status: "PENDING",
      },
    });

    await prisma.$transaction(async (tx) => {
      await voidRemainingPredictions(
        tx,
        matchId,
        fixtureCycle,
        2
      );
    });

    const updated =
      await prisma.prediction.findUniqueOrThrow({
        where: { id: prediction.id },
      });

    expect(updated.status).toBe("VOID");
    expect(updated.points).toBeNull();
    expect(updated.actualRuns).toBeNull();
    expect(updated.actualBucket).toBeNull();
    expect(updated.settledAt).not.toBeNull();
  });

  it("allows the same over in a new match cycle", async () => {
    const original =
      await prisma.prediction.findFirstOrThrow({
        where: {
          matchId,
          userId: fanId,
          cycle: 1,
          innings: 1,
          over: 0,
        },
      });

    // Move the isolated fixture to the next cycle.
    await prisma.match.update({
      where: { id: matchId },
      data: {
        cycle: 2,
        scriptIndex: 0,
      },
    });

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        innings: 1,
        over: 0,
        bucket: "11+",
      });

    expect(response.status).toBe(201);
    expect(response.body.prediction.cycle).toBe(2);
    expect(response.body.prediction.id).not.toBe(
      original.id
    );

    const count = await prisma.prediction.count({
      where: {
        matchId,
        userId: fanId,
        innings: 1,
        over: 0,
      },
    });

    expect(count).toBe(2);
  });

});



describe("Admin Simulation API", () => {
  const simulateEndpoint =
    "/api/matches/demo/simulate";

  it("rejects unauthenticated simulation requests", async () => {
    const response = await request(app)
      .post(simulateEndpoint);

    expect(response.status).toBe(401);
  });

  it("prevents fans from triggering simulation", async () => {
    const response = await request(app)
      .post(simulateEndpoint)
      .set("Authorization", `Bearer ${fanToken}`);

    expect(response.status).toBe(403);
  });

  it("returns 404 for an unsupported match", async () => {
    const response = await request(app)
      .post("/api/matches/nonexistent/simulate")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
  });

  it("returns 503 when the simulator is unavailable", async () => {
    const response = await request(app)
      .post(simulateEndpoint)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(503);
  });
});
