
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

const boundaryMatchId =
  `prediction-boundary-test-${randomUUID()}`;

const fixtureMatchIds = [
  matchId,
  boundaryMatchId,
];

let fanId: string;
let adminId: string;

let fanToken: string;
let adminToken: string;

let databaseVerified = false;

const endpoint =
  `/api/matches/${matchId}/predictions`;

const boundaryEndpoint =
  `/api/matches/${boundaryMatchId}/predictions`;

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

  databaseVerified = true;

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

  // Independent fixtures for the original tests
  // and the over-numbering boundary tests.
  for (const fixtureId of fixtureMatchIds) {
    await prisma.match.create({
      data: {
        id: fixtureId,
        teamA: script.teamA,
        teamB: script.teamB,
      },
    });

    await prisma.scriptBall.createMany({
      data: script.deliveries.map((delivery) => ({
        ...delivery,
        matchId: fixtureId,
      })),
    });
  }
});

afterAll(async () => {
  if (!databaseVerified) {
    return;
  }

  try {
    await prisma.prediction.deleteMany({
      where: {
        matchId: { in: fixtureMatchIds },
      },
    });

    await prisma.ball.deleteMany({
      where: {
        matchId: { in: fixtureMatchIds },
      },
    });

    await prisma.scriptBall.deleteMany({
      where: {
        matchId: { in: fixtureMatchIds },
      },
    });

    await prisma.match.deleteMany({
      where: {
        id: { in: fixtureMatchIds },
      },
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

// Advance the isolated boundary fixture to the
// first delivery of a specified innings and over.
//
// This deliberately skips earlier deliveries.
// It tests numbering and prediction eligibility,
// not complete match scoring or historical replay.
async function moveToOver(
  innings: 1 | 2,
  over: number
) {
  const delivery =
    await prisma.scriptBall.findFirstOrThrow({
      where: {
        matchId: boundaryMatchId,
        innings,
        over,
      },
      orderBy: {
        position: "asc",
      },
    });

  await prisma.match.update({
    where: {
      id: boundaryMatchId,
    },
    data: {
      scriptIndex: delivery.position,
    },
  });
}

function submitBoundaryPrediction(
  innings: number,
  over: number,
  bucket = "6-10"
) {
  return request(app)
    .post(boundaryEndpoint)
    .set("Authorization", `Bearer ${fanToken}`)
    .send({
      innings,
      over,
      bucket,
    });
}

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
    const finalDelivery =
      await prisma.scriptBall.findFirstOrThrow({
        where: { matchId },
        orderBy: { position: "desc" },
      });

    const unplayedOver = finalDelivery.over + 1;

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

// --------------------------------------------
// Zero-based over-numbering contract
// --------------------------------------------

describe("Prediction over-numbering contract", () => {
  it.each([-1, 20, 21, 1.5])(
    "rejects invalid over index %s",
    async (over) => {
      const response =
        await submitBoundaryPrediction(1, over);

      expect(response.status).toBe(400);
    }
  );

  it("accepts index 0 before the first delivery", async () => {
    const response =
      await submitBoundaryPrediction(1, 0);

    expect(response.status).toBe(201);

    expect(response.body.prediction).toMatchObject({
      innings: 1,
      over: 0,
      cycle: 1,
    });
  });

  it("uses the same index in predictions and ball events", async () => {
    const ball = await tick(boundaryMatchId);

    expect(ball.type).toBe("ball");
    expect(ball.innings).toBe(1);
    expect(ball.over).toBe(0);
    expect(ball.ball).toBe(0);

    const prediction =
      await prisma.prediction.findFirstOrThrow({
        where: {
          matchId: boundaryMatchId,
          userId: fanId,
          cycle: ball.cycle,
          innings: ball.innings,
          over: ball.over,
        },
      });

    expect(prediction.over).toBe(ball.over);
    expect(prediction.innings).toBe(ball.innings);
  });

  it("accepts the next zero-based over during the current over", async () => {
    const response =
      await submitBoundaryPrediction(1, 1);

    expect(response.status).toBe(201);

    expect(response.body.prediction).toMatchObject({
      innings: 1,
      over: 1,
      cycle: 1,
    });
  });

  it("locks index 1 when its first delivery occurs", async () => {
    await moveToOver(1, 1);

    const ball = await tick(boundaryMatchId);

    expect(ball.innings).toBe(1);
    expect(ball.over).toBe(1);
    expect(ball.ball).toBe(0);

    const response =
      await submitBoundaryPrediction(1, 1);

    expect(response.status).toBe(409);

    expect(response.body.error).toBe(
      "Predictions are locked for this over"
    );
  });

  it("accepts index 19 as the final T20 over", async () => {
    await moveToOver(1, 18);

    const ball = await tick(boundaryMatchId);

    expect(ball.innings).toBe(1);
    expect(ball.over).toBe(18);

    const response =
      await submitBoundaryPrediction(1, 19);

    expect(response.status).toBe(201);

    expect(response.body.prediction).toMatchObject({
      innings: 1,
      over: 19,
      cycle: 1,
    });
  });

  it("locks index 19 after the final over begins", async () => {
    await moveToOver(1, 19);

    const ball = await tick(boundaryMatchId);

    expect(ball.innings).toBe(1);
    expect(ball.over).toBe(19);

    const response =
      await submitBoundaryPrediction(1, 19);

    expect(response.status).toBe(409);

    expect(response.body.error).toBe(
      "Predictions are locked for this over"
    );
  });

  it("does not allow a nonexistent twentieth index", async () => {
    const response =
      await submitBoundaryPrediction(1, 20);

    expect(response.status).toBe(400);
  });

  it("resets over numbering at the innings transition", async () => {
    let reachedSecondInnings = false;

    // Complete the remainder of the final over.
    for (let i = 0; i < 30; i++) {
      const cursor =
        await prisma.match.findUniqueOrThrow({
          where: {
            id: boundaryMatchId,
          },
        });

      const next =
        await prisma.scriptBall.findUniqueOrThrow({
          where: {
            matchId_position: {
              matchId: boundaryMatchId,
              position: cursor.scriptIndex,
            },
          },
        });

      if (next.innings === 2) {
        expect(next.over).toBe(0);
        expect(next.ball).toBe(0);

        reachedSecondInnings = true;
        break;
      }

      await tick(boundaryMatchId);
    }

    expect(reachedSecondInnings).toBe(true);

    const response =
      await submitBoundaryPrediction(2, 0);

    expect(response.status).toBe(201);

    expect(response.body.prediction).toMatchObject({
      innings: 2,
      over: 0,
      cycle: 1,
    });
  });

  it("locks the second innings first over when play begins", async () => {
    const ball = await tick(boundaryMatchId);

    expect(ball.innings).toBe(2);
    expect(ball.over).toBe(0);
    expect(ball.ball).toBe(0);

    const response =
      await submitBoundaryPrediction(2, 0);

    expect(response.status).toBe(409);

    expect(response.body.error).toBe(
      "Predictions are locked for this over"
    );
  });

  it("allows index 1 as the next over in the second innings", async () => {
    const response =
      await submitBoundaryPrediction(2, 1);

    expect(response.status).toBe(201);

    expect(response.body.prediction).toMatchObject({
      innings: 2,
      over: 1,
      cycle: 1,
    });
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
