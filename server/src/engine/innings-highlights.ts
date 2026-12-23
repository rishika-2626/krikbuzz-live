import type {
  InningsSnapshot,
} from "../types/match.types.js";

import type {
  InningsHighlights,
} from "../types/innings-summary.types.js";

export type HighlightCategory =
  | "OVERVIEW"
  | "BATTING"
  | "BOWLING"
  | "BOUNDARIES"
  | "ECONOMY"
  | "EXTRAS";

export interface HighlightCandidate {
  id: string;
  category: HighlightCategory;
  text: string;
}

export function buildHighlightCandidates(
  innings: InningsSnapshot
): HighlightCandidate[] {
  if (!innings.isComplete) {
    throw new Error(
      "Cannot summarize an incomplete innings"
    );
  }

  const { score, players, battingTeam } = innings;

  const candidates: HighlightCandidate[] = [
    {
      id: "overview",
      category: "OVERVIEW",
      text:
        `${battingTeam} finished with ` +
        `${score.runs}/${score.wickets} in ` +
        `${score.overs} overs at a run rate of ` +
        `${score.runRate.toFixed(2)}.`,
    },
  ];

  // --------------------------------------------------
  // Leading run scorers
  // --------------------------------------------------

  const highestRuns = Math.max(
    0,
    ...players.batting.map((player) => player.runs)
  );

  const topScorers = players.batting.filter(
    (player) => player.runs === highestRuns
  );

  if (highestRuns > 0) {
    const text =
      topScorers.length === 1
        ? `${topScorers[0].player} led the batting ` +
          `with ${highestRuns} runs off ` +
          `${topScorers[0].balls} balls.`
        : `${topScorers.map((p) => p.player).join(", ")} ` +
          `shared the highest score with ` +
          `${highestRuns} runs each.`;

    candidates.push({
      id: "top-scorer",
      category: "BATTING",
      text,
    });
  }

  // --------------------------------------------------
  // Leading wicket takers
  // --------------------------------------------------

  const highestWickets = Math.max(
    0,
    ...players.bowling.map(
      (player) => player.wickets
    )
  );

  const topBowlers = players.bowling.filter(
    (player) => player.wickets === highestWickets
  );

  if (highestWickets > 0) {
    const text =
      topBowlers.length === 1
        ? `${topBowlers[0].player} led the bowling ` +
          `with ${highestWickets} ` +
          `${highestWickets === 1 ? "wicket" : "wickets"}, ` +
          `conceding ${topBowlers[0].runsConceded} runs.`
        : `${topBowlers.map((p) => p.player).join(", ")} ` +
          `shared the bowling honours with ` +
          `${highestWickets} ` +
          `${highestWickets === 1 ? "wicket" : "wickets"} each.`;

    candidates.push({
      id: "top-bowler",
      category: "BOWLING",
      text,
    });
  }

  // --------------------------------------------------
  // Boundary statistics
  // --------------------------------------------------

  const fours = players.batting.reduce(
    (total, player) => total + player.fours,
    0
  );

  const sixes = players.batting.reduce(
    (total, player) => total + player.sixes,
    0
  );

  candidates.push({
    id: "boundaries",
    category: "BOUNDARIES",
    text:
      `${battingTeam} recorded ${fours} fours ` +
      `and ${sixes} sixes during the innings.`,
  });

  // --------------------------------------------------
  // Most economical bowler
  // Minimum one completed over
  // --------------------------------------------------

  const eligibleBowlers = players.bowling
    .filter((player) => player.legalBalls >= 6)
    .sort((a, b) => a.economy - b.economy);

  const bestEconomy = eligibleBowlers[0];

  if (bestEconomy) {
    const leaders = eligibleBowlers.filter(
      (player) =>
        player.economy === bestEconomy.economy
    );

    candidates.push({
      id: "economy",
      category: "ECONOMY",
      text:
        `${leaders.map((p) => p.player).join(", ")} ` +
        `${leaders.length === 1 ? "recorded" : "shared"} ` +
        `the best economy rate of ` +
        `${bestEconomy.economy.toFixed(2)} ` +
        `among bowlers who completed at least one over.`,
    });
  }

  // --------------------------------------------------
  // Extras
  // --------------------------------------------------

  candidates.push({
    id: "extras",
    category: "EXTRAS",
    text:
      `${battingTeam} received ${score.extras} ` +
      `extras during the innings.`,
  });

  return candidates;
}

export function buildFallbackHighlights(
  candidates: HighlightCandidate[]
): InningsHighlights {
  const preferredIds = [
    "overview",
    "top-scorer",
    "top-bowler",
    "boundaries",
    "economy",
    "extras",
  ];

  const selected = preferredIds
    .map((id) =>
      candidates.find(
        (candidate) => candidate.id === id
      )
    )
    .filter(
      (candidate): candidate is HighlightCandidate =>
        candidate !== undefined
    )
    .slice(0, 3);

  if (selected.length !== 3) {
    throw new Error(
      "Insufficient innings highlight candidates"
    );
  }

  return [
    selected[0].text,
    selected[1].text,
    selected[2].text,
  ];
}