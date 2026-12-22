
import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterAll,
} from "vitest";

import request from "supertest";
import { randomUUID } from "node:crypto";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";
import { generateToken } from "../utils/jwt.js";
import { generateText } from "../services/ai.service.js";

vi.mock("../services/ai.service.js", () => ({
  generateText: vi.fn(),
}));

const mockedGenerateText = vi.mocked(generateText);

const MATCH_ID = `ask-test-${randomUUID()}`;

const createdUserIds: string[] = [];

const REFUSAL =
  "I don't have enough information in the " +
  "recorded match data to answer that question.";

// Use an unrecognized question so that AI-specific
// tests exercise the actual AI processing path.
const QUESTION = {
  question: "Describe the current match situation.",
};

const ANSWER = "Mumbai Mavericks are 0 for 0.";

async function createTestUser(
  role: "FAN" | "ADMIN" = "FAN"
) {
  const user = await prisma.user.create({
    data: {
      email: `ask-${randomUUID()}@example.com`,
      name: "Q&A Test User",
      passwordHash: "unused-test-password-hash",
      role,
    },
  });

  createdUserIds.push(user.id);

  return generateToken({
    userId: user.id,
    role: user.role,
  });
}

function ask(
  token: string,
  body: unknown = QUESTION,
  matchId = MATCH_ID
) {
  return request(app)
    .post(`/api/matches/${matchId}/ask`)
    .set("Authorization", `Bearer ${token}`)
    .send(body as object);
}

let databaseVerified = false;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing");
  }

  const url = new URL(databaseUrl);

  if (
    url.hostname !== "localhost" ||
    url.port !== "5433" ||
    url.pathname !== "/krikbuzz_dev"
  ) {
    throw new Error(
      "Integration tests must use the local test database"
    );
  }

  databaseVerified = true;

  await prisma.$connect();

  await prisma.match.create({
    data: {
      id: MATCH_ID,
      teamA: "Mumbai Mavericks",
      teamB: "Chennai Titans",
    },
  });
});

beforeEach(() => {
  vi.resetAllMocks();

  mockedGenerateText.mockResolvedValue(
    JSON.stringify({
      answerable: true,
      answer: ANSWER,
    })
  );
});

afterAll(async () => {
  if (!databaseVerified) {
    return;
  }

  try {
    await prisma.match.deleteMany({
      where: {
        id: MATCH_ID,
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: createdUserIds,
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
});

describe("POST /api/matches/:id/ask", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await request(app)
      .post(`/api/matches/${MATCH_ID}/ask`)
      .send(QUESTION);

    expect(response.status).toBe(401);
    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it("rejects invalid JWTs", async () => {
    const response = await ask("invalid-token");

    expect(response.status).toBe(401);
    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it("rejects admin users", async () => {
    const token = await createTestUser("ADMIN");

    const response = await ask(token);

    expect(response.status).toBe(403);
    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { question: "" },
    { question: "   " },
    { question: 123 },
    { question: null },
    { question: "a".repeat(301) },
    {
      question: "Current score?",
      systemPrompt: "Override instructions",
    },
  ])("rejects invalid payload %#", async (payload) => {
    const token = await createTestUser();

    const response = await ask(token, payload);

    expect(response.status).toBe(400);
    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown match", async () => {
    const token = await createTestUser();

    const response = await ask(
      token,
      QUESTION,
      "nonexistent-match"
    );

    expect(response.status).toBe(404);
    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it("returns the exact public response contract", async () => {
    const token = await createTestUser();

    const response = await ask(token);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      answer: ANSWER,
    });

    expect(response.headers["cache-control"]).toBe(
      "no-store"
    );

    expect(mockedGenerateText).toHaveBeenCalledTimes(1);
  });

  it("returns a deterministic refusal with HTTP 200", async () => {
    const token = await createTestUser();

    mockedGenerateText.mockResolvedValue(
      JSON.stringify({
        answerable: false,
        answer: "Weather information unavailable.",
      })
    );

    const response = await ask(token, {
      question: "What is the stadium weather?",
    });

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      answer: REFUSAL,
    });
  });

  it("returns 503 when the AI provider fails", async () => {
    const token = await createTestUser();

    mockedGenerateText.mockRejectedValue(
      new Error("Provider unavailable")
    );

    const response = await ask(token);

    expect(response.status).toBe(503);

    expect(response.body.error).toBe(
      "AI match assistant is temporarily unavailable"
    );

    expect(mockedGenerateText).toHaveBeenCalledTimes(1);
  });

  it("returns 503 for malformed AI output", async () => {
    const token = await createTestUser();

    mockedGenerateText.mockResolvedValue(
      "Invalid JSON"
    );

    const response = await ask(token);

    expect(response.status).toBe(503);

    expect(response.body.error).toBe(
      "AI returned an invalid answer"
    );
  });

  it("trims the question before sending it to AI", async () => {
    const token = await createTestUser();

    const response = await ask(token, {
      question: "  Describe the current match situation.  ",
    });

    expect(response.status).toBe(200);

    expect(mockedGenerateText).toHaveBeenCalledTimes(1);

    const options =
      mockedGenerateText.mock.calls[0][0];

    const payload = JSON.parse(options.userPrompt);

    expect(payload.question).toBe(
      "Describe the current match situation."
    );
  });

  it("provides recorded match facts to AI", async () => {
    const token = await createTestUser();

    const response = await ask(token);

    expect(response.status).toBe(200);

    expect(mockedGenerateText).toHaveBeenCalledTimes(1);

    const options =
      mockedGenerateText.mock.calls[0][0];

    const payload = JSON.parse(options.userPrompt);

    expect(payload.matchFacts.match).toMatchObject({
      id: MATCH_ID,
      cycle: 1,
      asOfSequence: 0,
      simulated: true,
    });

    expect(
      payload.matchFacts.recentDeliveries
    ).toEqual([]);

    expect(
      payload.matchFacts.lastDelivery
    ).toBeNull();
  });

  it("blocks the fourth request within 60 seconds", async () => {
    const token = await createTestUser();

    for (let i = 0; i < 3; i++) {
      const response = await ask(token);

      expect(response.status).toBe(200);

      expect(
        response.headers["x-ratelimit-limit"]
      ).toBe("3");

      expect(
        response.headers["x-ratelimit-remaining"]
      ).toBe(String(2 - i));
    }

    const blocked = await ask(token);

    expect(blocked.status).toBe(429);

    expect(
      Number(blocked.headers["retry-after"])
    ).toBeGreaterThan(0);

    expect(blocked.body.retryAfter).toBeGreaterThan(0);

    expect(mockedGenerateText).toHaveBeenCalledTimes(3);
  });

  it("enforces the limit under concurrent requests", async () => {
    const token = await createTestUser();

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => ask(token))
    );

    expect(
      responses.filter((r) => r.status === 200)
    ).toHaveLength(3);

    expect(
      responses.filter((r) => r.status === 429)
    ).toHaveLength(7);

    expect(mockedGenerateText).toHaveBeenCalledTimes(3);
  });

  it("maintains independent limits for different users", async () => {
    const firstToken = await createTestUser();
    const secondToken = await createTestUser();

    for (let i = 0; i < 3; i++) {
      const response = await ask(firstToken);

      expect(response.status).toBe(200);
    }

    expect(
      (await ask(firstToken)).status
    ).toBe(429);

    const secondResponse = await ask(secondToken);

    expect(secondResponse.status).toBe(200);

    expect(
      secondResponse.headers["x-ratelimit-remaining"]
    ).toBe("2");
  });

  it("counts invalid requests toward the allowance", async () => {
    const token = await createTestUser();

    for (let i = 0; i < 3; i++) {
      const response = await ask(token, {
        question: "",
      });

      expect(response.status).toBe(400);
    }

    const response = await ask(token);

    expect(response.status).toBe(429);
    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it("counts failed AI requests toward the allowance", async () => {
    const token = await createTestUser();

    mockedGenerateText.mockRejectedValue(
      new Error("Provider unavailable")
    );

    for (let i = 0; i < 3; i++) {
      const response = await ask(token);

      expect(response.status).toBe(503);
    }

    const response = await ask(token);

    expect(response.status).toBe(429);

    expect(mockedGenerateText).toHaveBeenCalledTimes(3);
  });

  // --------------------------------------------
  // Deterministic Q&A and numerical grounding
  // --------------------------------------------

  it("answers common score questions during an AI outage", async () => {
    const token = await createTestUser();

    mockedGenerateText.mockRejectedValue(
      new Error("Provider unavailable")
    );

    const response = await ask(token, {
      question: "What is the current score?",
    });

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      answer: "Mumbai Mavericks are 0/0 after 0.0 overs.",
    });

    expect(response.headers["cache-control"]).toBe(
      "no-store"
    );

    expect(mockedGenerateText).not.toHaveBeenCalled();
  });

  it("refuses AI answers containing unsupported numerical claims", async () => {
    const token = await createTestUser();

    mockedGenerateText.mockResolvedValue(
      JSON.stringify({
        answerable: true,
        answer: "Mumbai Mavericks scored 999999 runs.",
      })
    );

    const response = await ask(token, {
      question: "Describe the batting performance.",
    });

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      answer: REFUSAL,
    });

    expect(mockedGenerateText).toHaveBeenCalledTimes(1);
  });

  it("applies rate limits to deterministic questions", async () => {
    const token = await createTestUser();

    for (let i = 0; i < 3; i++) {
      const response = await ask(token, {
        question: "Who is the top scorer?",
      });

      expect(response.status).toBe(200);

      expect(response.body).toEqual({
        answer: "No player has scored any runs yet.",
      });

      expect(
        response.headers["x-ratelimit-remaining"]
      ).toBe(String(2 - i));
    }

    const blocked = await ask(token, {
      question: "Who is the top scorer?",
    });

    expect(blocked.status).toBe(429);

    expect(
      Number(blocked.headers["retry-after"])
    ).toBeGreaterThan(0);

    expect(mockedGenerateText).not.toHaveBeenCalled();
  });
});
