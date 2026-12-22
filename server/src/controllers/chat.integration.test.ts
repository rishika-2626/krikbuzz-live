
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";

import request from "supertest";
import { randomUUID } from "node:crypto";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";
import { generateToken } from "../utils/jwt.js";

import {
  moderateMessage,
  ModerationError,
} from "../services/moderation.service.js";

import {
  broadcastChatMessage,
} from "../realtime/broadcast.js";

vi.mock("../services/moderation.service.js", () => ({
  moderateMessage: vi.fn(),

  ModerationError: class ModerationError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "ModerationError";
    }
  },
}));

vi.mock("../realtime/broadcast.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../realtime/broadcast.js")
    >();

  return {
    ...actual,
    broadcastChatMessage: vi.fn(),
  };
});

const mockedModerate = vi.mocked(moderateMessage);
const mockedBroadcast = vi.mocked(broadcastChatMessage);

const matchId = `chat-test-${randomUUID()}`;
const endpoint = `/api/matches/${matchId}/chat`;

const userIds: string[] = [];

let adminToken: string;
let fanToken: string;
let fanId: string;
let databaseReady = false;

async function createTestUser(
  role: "FAN" | "ADMIN"
) {
  const user = await prisma.user.create({
    data: {
      email: `${randomUUID()}@example.com`,
      name: `Chat Test ${role}`,
      passwordHash: "integration-test-placeholder",
      role,
    },
  });

  userIds.push(user.id);

  return {
    id: user.id,
    token: generateToken({
      userId: user.id,
      role: user.role,
    }),
  };
}

beforeAll(async () => {
  const url = new URL(
    process.env.DATABASE_URL ?? ""
  );

  if (
    url.hostname !== "localhost" ||
    url.port !== "5433" ||
    url.pathname !== "/krikbuzz_dev"
  ) {
    throw new Error(
      "Chat integration tests require the local test database"
    );
  }

  await prisma.$connect();
  databaseReady = true;

  await prisma.match.create({
    data: {
      id: matchId,
      teamA: "Test Team A",
      teamB: "Test Team B",
    },
  });

  const admin = await createTestUser("ADMIN");
  adminToken = admin.token;
});

beforeEach(async () => {
  vi.resetAllMocks();

  // Each test receives an independent rate-limit key.
  const fan = await createTestUser("FAN");

  fanToken = fan.token;
  fanId = fan.id;

  mockedModerate.mockResolvedValue({
    allowed: true,
    category: "SAFE",
  });
});

afterAll(async () => {
  if (!databaseReady) {
    return;
  }

  try {
    await prisma.chatMessage.deleteMany({
      where: { matchId },
    });

    await prisma.match.deleteMany({
      where: { id: matchId },
    });

    await prisma.user.deleteMany({
      where: {
        id: { in: userIds },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
});

describe("Chat API", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await request(app)
      .post(endpoint)
      .send({ text: "Hello!" });

    expect(response.status).toBe(401);
    expect(mockedModerate).not.toHaveBeenCalled();
  });

  it("rejects invalid authentication tokens", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", "Bearer invalid-token")
      .send({ text: "Hello!" });

    expect(response.status).toBe(401);
    expect(mockedModerate).not.toHaveBeenCalled();
  });

  it("rejects admin chat submissions", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ text: "Hello!" });

    expect(response.status).toBe(403);
    expect(mockedModerate).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { text: "" },
    { text: "   " },
    { text: "a".repeat(501) },
    { text: 123 },
    { text: "Hello!", userId: "another-user" },
  ])("rejects invalid payload %#", async (payload) => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send(payload);

    expect(response.status).toBe(400);
    expect(mockedModerate).not.toHaveBeenCalled();
    expect(mockedBroadcast).not.toHaveBeenCalled();
  });

  it("rejects unknown matches before moderation", async () => {
    const response = await request(app)
      .post("/api/matches/nonexistent-match/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Hello!" });

    expect(response.status).toBe(404);
    expect(mockedModerate).not.toHaveBeenCalled();
  });

  it("persists and broadcasts approved messages", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        text: "  What a brilliant six!  ",
      });

    expect(response.status).toBe(201);

    const message = response.body.message;

    expect(message).toMatchObject({
      matchId,
      userId: fanId,
      userName: "Chat Test FAN",
      text: "What a brilliant six!",
    });

    expect(message.id).toBeDefined();
    expect(message.createdAt).toBeDefined();
    expect(message).not.toHaveProperty("email");
    expect(message).not.toHaveProperty("passwordHash");

    const stored = await prisma.chatMessage.findUnique({
      where: { id: message.id },
    });

    expect(stored?.text).toBe("What a brilliant six!");
    expect(stored?.userId).toBe(fanId);

    expect(mockedModerate).toHaveBeenCalledWith(
      "What a brilliant six!"
    );

    expect(mockedBroadcast).toHaveBeenCalledTimes(1);

    expect(mockedBroadcast).toHaveBeenCalledWith({
      type: "chat",
      ...message,
    });

    expect(
      mockedBroadcast.mock.calls[0][0]
    ).not.toHaveProperty("seq");
  });

  it("rejects abusive messages without persistence", async () => {
    mockedModerate.mockResolvedValueOnce({
      allowed: false,
      category: "HARASSMENT",
    });

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({
        text: "You are a worthless idiot.",
      });

    expect(response.status).toBe(422);

    const count = await prisma.chatMessage.count({
      where: {
        matchId,
        userId: fanId,
      },
    });

    expect(count).toBe(0);
    expect(mockedBroadcast).not.toHaveBeenCalled();
  });

  it("fails closed when moderation is unavailable", async () => {
    mockedModerate.mockRejectedValueOnce(
      new ModerationError("AI unavailable")
    );

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Hello!" });

    expect(response.status).toBe(503);

    const count = await prisma.chatMessage.count({
      where: {
        matchId,
        userId: fanId,
      },
    });

    expect(count).toBe(0);
    expect(mockedBroadcast).not.toHaveBeenCalled();
  });

  it("rejects the sixth request with HTTP 429", async () => {
    for (let i = 0; i < 5; i++) {
      const response = await request(app)
        .post(endpoint)
        .set("Authorization", `Bearer ${fanToken}`)
        .send({ text: `Message ${i + 1}` });

      expect(response.status).toBe(201);
    }

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Message 6" });

    expect(response.status).toBe(429);

    expect(
      Number(response.headers["retry-after"])
    ).toBeGreaterThan(0);

    expect(mockedModerate).toHaveBeenCalledTimes(5);
    expect(mockedBroadcast).toHaveBeenCalledTimes(5);
  });

  it("enforces limits under concurrent requests", async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post(endpoint)
          .set("Authorization", `Bearer ${fanToken}`)
          .send({ text: `Concurrent message ${i}` })
      )
    );

    expect(
      responses.filter((r) => r.status === 201)
    ).toHaveLength(5);

    expect(
      responses.filter((r) => r.status === 429)
    ).toHaveLength(5);

    expect(mockedModerate).toHaveBeenCalledTimes(5);
    expect(mockedBroadcast).toHaveBeenCalledTimes(5);

    const count = await prisma.chatMessage.count({
      where: {
        matchId,
        userId: fanId,
      },
    });

    expect(count).toBe(5);
  });

  it("counts rejected messages toward the rate limit", async () => {
    mockedModerate.mockResolvedValue({
      allowed: false,
      category: "HARASSMENT",
    });

    for (let i = 0; i < 5; i++) {
      const response = await request(app)
        .post(endpoint)
        .set("Authorization", `Bearer ${fanToken}`)
        .send({ text: `Rejected message ${i}` });

      expect(response.status).toBe(422);
    }

    const response = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Another message" });

    expect(response.status).toBe(429);
    expect(mockedModerate).toHaveBeenCalledTimes(5);
    expect(mockedBroadcast).not.toHaveBeenCalled();
  });

  it("maintains independent rate limits for users", async () => {
    for (let i = 0; i < 5; i++) {
      const response = await request(app)
        .post(endpoint)
        .set("Authorization", `Bearer ${fanToken}`)
        .send({ text: `Message ${i}` });

      expect(response.status).toBe(201);
    }

    const secondFan = await createTestUser("FAN");

    const response = await request(app)
      .post(endpoint)
      .set(
        "Authorization",
        `Bearer ${secondFan.token}`
      )
      .send({ text: "Hello from another fan!" });

    expect(response.status).toBe(201);
  });
});

describe("Chat history API", () => {
  it("returns persisted messages without authentication", async () => {
    const sent = await request(app)
      .post(endpoint)
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "History test message" });

    expect(sent.status).toBe(201);

    const response = await request(app).get(endpoint);

    expect(response.status).toBe(200);

    expect(response.body.messages).toEqual(
      expect.arrayContaining([sent.body.message])
    );

    expect(response.headers["cache-control"]).toBe(
      "no-store"
    );
  });

  it("returns 404 for unknown matches", async () => {
    const response = await request(app).get(
      "/api/matches/nonexistent-match/chat"
    );

    expect(response.status).toBe(404);
  });

  it("returns at most 50 messages in chronological order", async () => {
    const start = Date.now() + 1000;

    await prisma.chatMessage.createMany({
      data: Array.from({ length: 60 }, (_, i) => ({
        matchId,
        userId: fanId,
        text: `History fixture ${i}`,
        createdAt: new Date(start + i * 1000),
      })),
    });

    const response = await request(app).get(endpoint);

    expect(response.status).toBe(200);

    const messages = response.body.messages;

    expect(messages).toHaveLength(50);

    expect(messages[0].text).toBe(
      "History fixture 10"
    );

    expect(messages[49].text).toBe(
      "History fixture 59"
    );

    for (let i = 1; i < messages.length; i++) {
      expect(
        Date.parse(messages[i].createdAt)
      ).toBeGreaterThanOrEqual(
        Date.parse(messages[i - 1].createdAt)
      );
    }
  });
});
