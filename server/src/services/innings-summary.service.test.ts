import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from "vitest";

import {
  generateText,
  isAIConfigured,
} from "./ai.service.js";

import {
  generateInningsSummary,
  clearInningsSummaryCache,
} from "./innings-summary.service.js";

import type {
  InningsSnapshot,
} from "../types/match.types.js";

vi.mock("./ai.service.js", () => ({
  generateText: vi.fn(),
  isAIConfigured: vi.fn(),
}));

const mockGenerateText = vi.mocked(generateText);
const mockIsAIConfigured = vi.mocked(isAIConfigured);

const validResponse = JSON.stringify({
  selectedIds: [
    "overview",
    "top-scorer",
    "top-bowler",
  ],
});

function createInnings(): InningsSnapshot {
  return {
    innings: 1,
    battingTeam: "Mumbai Mavericks",
    bowlingTeam: "Chennai Titans",
    isComplete: true,

    score: {
      runs: 150,
      wickets: 1,
      legalBalls: 120,
      totalDeliveries: 120,
      extras: 0,
      overs: "20.0",
      runRate: 7.5,
    },

    players: {
      batting: [
        {
          player: "Player A",
          runs: 100,
          balls: 80,
          fours: 10,
          sixes: 4,
          strikeRate: 125,
          isOut: false,
          dismissal: null,
        },
        {
          player: "Player B",
          runs: 50,
          balls: 40,
          fours: 5,
          sixes: 1,
          strikeRate: 125,
          isOut: true,
          dismissal: "bowled",
        },
      ],

      bowling: [
        {
          player: "Bowler A",
          legalBalls: 24,
          overs: "4.0",
          maidens: 0,
          runsConceded: 30,
          wickets: 1,
          economy: 7.5,
          wides: 0,
          noBalls: 0,
        },
      ],
    },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  clearInningsSummaryCache();

  mockIsAIConfigured.mockReturnValue(true);
  mockGenerateText.mockResolvedValue(validResponse);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AI innings summary service", () => {
  it("returns three verified AI-selected highlights", async () => {
    const summary = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(summary.source).toBe("AI");
    expect(summary.highlights).toHaveLength(3);
    expect(summary.highlights[0]).toContain("150/1");
    expect(summary.highlights[1]).toContain("Player A");
    expect(summary.highlights[2]).toContain("Bowler A");
  });

  it("preserves match and cycle metadata", async () => {
    const summary = await generateInningsSummary(
      "demo",
      42,
      createInnings()
    );

    expect(summary.matchId).toBe("demo");
    expect(summary.cycle).toBe(42);
    expect(summary.innings).toBe(1);
    expect(summary.battingTeam).toBe("Mumbai Mavericks");
  });

  it("reuses cached AI selections", async () => {
    await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(mockGenerateText).toHaveBeenCalledTimes(1);
  });

  it("reuses identical statistics across cycles", async () => {
    const first = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    const second = await generateInningsSummary(
      "demo",
      2,
      createInnings()
    );

    expect(mockGenerateText).toHaveBeenCalledTimes(1);

    expect(first.highlights).toEqual(second.highlights);
    expect(first.cycle).toBe(1);
    expect(second.cycle).toBe(2);
  });

  it("generates a new selection when facts change", async () => {
    await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    const changed = createInnings();

    changed.score.runs = 160;
    changed.score.runRate = 8;

    await generateInningsSummary(
      "demo",
      2,
      changed
    );

    expect(mockGenerateText).toHaveBeenCalledTimes(2);
  });

  it("deduplicates 50 concurrent requests", async () => {
    const requests = Array.from(
      { length: 50 },
      (_, index) =>
        generateInningsSummary(
          "demo",
          index + 1,
          createInnings()
        )
    );

    const summaries = await Promise.all(requests);

    expect(summaries).toHaveLength(50);
    expect(mockGenerateText).toHaveBeenCalledTimes(1);

    summaries.forEach((summary, index) => {
      expect(summary.source).toBe("AI");
      expect(summary.highlights).toHaveLength(3);
      expect(summary.cycle).toBe(index + 1);
    });
  });

  it("uses fallback when AI is not configured", async () => {
    mockIsAIConfigured.mockReturnValue(false);

    const summary = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(summary.source).toBe("FALLBACK");
    expect(summary.highlights).toHaveLength(3);
    expect(mockGenerateText).not.toHaveBeenCalled();
  });

  it("uses fallback when AI requests fail", async () => {
    mockGenerateText.mockRejectedValue(
      new Error("AI unavailable")
    );

    const summary = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(summary.source).toBe("FALLBACK");
    expect(summary.highlights).toHaveLength(3);
  });

  it("rejects malformed AI JSON", async () => {
    mockGenerateText.mockResolvedValue("invalid JSON");

    const summary = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(summary.source).toBe("FALLBACK");
  });

  it.each([
    [
      "duplicate IDs",
      ["overview", "top-scorer", "top-scorer"],
    ],
    [
      "unknown IDs",
      ["overview", "top-scorer", "invented-fact"],
    ],
    [
      "missing overview",
      ["boundaries", "top-scorer", "top-bowler"],
    ],
    [
      "too few IDs",
      ["overview", "top-scorer"],
    ],
    [
      "too many IDs",
      ["overview", "top-scorer", "top-bowler", "extras"],
    ],
  ])("rejects AI selections with %s", async (_, ids) => {
    mockGenerateText.mockResolvedValue(
      JSON.stringify({ selectedIds: ids })
    );

    const summary = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(summary.source).toBe("FALLBACK");
    expect(summary.highlights).toHaveLength(3);
  });

  it("temporarily caches fallback results", async () => {
    mockGenerateText.mockRejectedValue(
      new Error("AI unavailable")
    );

    await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    await generateInningsSummary(
      "demo",
      2,
      createInnings()
    );

    expect(mockGenerateText).toHaveBeenCalledTimes(1);
  });

  it("retries AI after fallback cache expiration", async () => {
    vi.useFakeTimers();

    mockGenerateText.mockRejectedValueOnce(
      new Error("AI unavailable")
    );

    const first = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    expect(first.source).toBe("FALLBACK");

    vi.advanceTimersByTime(60_001);

    const second = await generateInningsSummary(
      "demo",
      2,
      createInnings()
    );

    expect(second.source).toBe("AI");
    expect(mockGenerateText).toHaveBeenCalledTimes(2);
  });

  it("rejects incomplete innings without calling AI", async () => {
    const innings = createInnings();

    innings.isComplete = false;

    await expect(
      generateInningsSummary("demo", 1, innings)
    ).rejects.toThrow(
      "Cannot summarize an incomplete innings"
    );

    expect(mockGenerateText).not.toHaveBeenCalled();
  });

  it("protects cached highlights from caller mutation", async () => {
    const first = await generateInningsSummary(
      "demo",
      1,
      createInnings()
    );

    first.highlights[0] = "Modified text";

    const second = await generateInningsSummary(
      "demo",
      2,
      createInnings()
    );

    expect(second.highlights[0]).toContain("150/1");
    expect(mockGenerateText).toHaveBeenCalledTimes(1);
  });
});