import {
  describe,
  it,
  expect,
} from "vitest";

import {
  buildHighlightCandidates,
  buildFallbackHighlights,
} from "./innings-highlights.js";

import type {
  InningsSnapshot,
} from "../types/match.types.js";

function createInnings(): InningsSnapshot {
  return {
    innings: 1,
    battingTeam: "Mumbai Mavericks",
    bowlingTeam: "Chennai Titans",
    isComplete: true,

    score: {
      runs: 150,
      wickets: 2,
      legalBalls: 120,
      totalDeliveries: 125,
      extras: 5,
      overs: "20.0",
      runRate: 7.5,
    },

    players: {
      batting: [
        {
          player: "Player A",
          runs: 80,
          balls: 60,
          fours: 8,
          sixes: 3,
          strikeRate: 133.33,
          isOut: false,
          dismissal: null,
        },
        {
          player: "Player B",
          runs: 65,
          balls: 60,
          fours: 5,
          sixes: 2,
          strikeRate: 108.33,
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
          runsConceded: 24,
          wickets: 2,
          economy: 6,
          wides: 0,
          noBalls: 0,
        },
        {
          player: "Bowler B",
          legalBalls: 24,
          overs: "4.0",
          maidens: 0,
          runsConceded: 32,
          wickets: 0,
          economy: 8,
          wides: 0,
          noBalls: 0,
        },
      ],
    },
  };
}

describe("Innings highlight candidates", () => {
  it("includes the correct innings overview", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const overview = candidates.find(
      (candidate) => candidate.id === "overview"
    );

    expect(overview?.text).toContain("150/2");
    expect(overview?.text).toContain("20.0");
    expect(overview?.text).toContain("7.50");
  });

  it("identifies the highest run scorer", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const highlight = candidates.find(
      (candidate) => candidate.id === "top-scorer"
    );

    expect(highlight?.text).toContain("Player A");
    expect(highlight?.text).toContain("80 runs");
  });

  it("identifies the leading wicket taker", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const highlight = candidates.find(
      (candidate) => candidate.id === "top-bowler"
    );

    expect(highlight?.text).toContain("Bowler A");
    expect(highlight?.text).toContain("2 wickets");
  });

  it("calculates total boundaries", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const highlight = candidates.find(
      (candidate) => candidate.id === "boundaries"
    );

    expect(highlight?.text).toContain("13 fours");
    expect(highlight?.text).toContain("5 sixes");
  });

  it("identifies the best economy rate", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const highlight = candidates.find(
      (candidate) => candidate.id === "economy"
    );

    expect(highlight?.text).toContain("Bowler A");
    expect(highlight?.text).toContain("6.00");
  });

  it("excludes bowlers with fewer than six legal balls", () => {
    const innings = createInnings();

    innings.players.bowling[0].legalBalls = 5;

    const candidates =
      buildHighlightCandidates(innings);

    const highlight = candidates.find(
      (candidate) => candidate.id === "economy"
    );

    expect(highlight?.text).toContain("Bowler B");
  });

  it("handles tied highest run scorers", () => {
    const innings = createInnings();

    innings.players.batting[1].runs = 80;

    const candidates =
      buildHighlightCandidates(innings);

    const highlight = candidates.find(
      (candidate) => candidate.id === "top-scorer"
    );

    expect(highlight?.text).toContain("Player A");
    expect(highlight?.text).toContain("Player B");
    expect(highlight?.text).toContain("80 runs each");
  });

  it("handles tied leading wicket takers", () => {
    const innings = createInnings();

    innings.players.bowling[1].wickets = 2;

    const candidates =
      buildHighlightCandidates(innings);

    const highlight = candidates.find(
      (candidate) => candidate.id === "top-bowler"
    );

    expect(highlight?.text).toContain("Bowler A");
    expect(highlight?.text).toContain("Bowler B");
  });

  it("omits wicket-taking highlights when no bowler takes a wicket", () => {
    const innings = createInnings();

    innings.players.bowling.forEach((player) => {
      player.wickets = 0;
    });

    const candidates =
      buildHighlightCandidates(innings);

    expect(
      candidates.some(
        (candidate) => candidate.id === "top-bowler"
      )
    ).toBe(false);
  });

  it("rejects incomplete innings", () => {
    const innings = createInnings();

    innings.isComplete = false;

    expect(() =>
      buildHighlightCandidates(innings)
    ).toThrow("Cannot summarize an incomplete innings");
  });
});

describe("Fallback innings highlights", () => {
  it("returns exactly three highlights", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const highlights =
      buildFallbackHighlights(candidates);

    expect(highlights).toHaveLength(3);
  });

  it("prioritizes overview, batting and bowling", () => {
    const candidates =
      buildHighlightCandidates(createInnings());

    const highlights =
      buildFallbackHighlights(candidates);

    expect(highlights[0]).toContain("150/2");
    expect(highlights[1]).toContain("Player A");
    expect(highlights[2]).toContain("Bowler A");
  });

  it("handles innings without individual player statistics", () => {
    const innings = createInnings();

    innings.players.batting = [];
    innings.players.bowling = [];

    const candidates =
      buildHighlightCandidates(innings);

    const highlights =
      buildFallbackHighlights(candidates);

    expect(highlights).toHaveLength(3);
    expect(highlights[0]).toContain("150/2");
    expect(highlights[1]).toContain("fours");
    expect(highlights[2]).toContain("extras");
  });

  it("rejects insufficient candidates", () => {
    expect(() =>
      buildFallbackHighlights([])
    ).toThrow("Insufficient innings highlight candidates");
  });
});