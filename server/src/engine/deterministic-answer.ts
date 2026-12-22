
import type {
  MatchContext,
} from "./match-context.js";

function normalizeQuestion(question: string): string {
  return question
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[?!.]+$/g, "")
    .trim();
}

export function getDeterministicAnswer(
  question: string,
  context: MatchContext
): string | null {
  const q = normalizeQuestion(question);

  // Top scorer across the current match cycle.
  if (
    /^(?:who is|who's|who was) (?:the )?(?:top|highest) (?:run )?scorer$/.test(q) ||
    /^who (?:has scored|scored) the most runs$/.test(q) ||
    /^(?:top|highest) (?:run )?scorer$/.test(q)
  ) {
    const leaders = context.leaders.topScorers;

    if (leaders.length === 0) {
      return "No player has scored any runs yet.";
    }

    if (leaders.length === 1) {
      const player = leaders[0]!;

      return `${player.player} (${player.team}) is the top scorer with ${player.value} runs.`;
    }

    const names = leaders
      .map((player) => `${player.player} (${player.team})`)
      .join(", ");

    return `${names} are tied as the top scorers with ${leaders[0]!.value} runs each.`;
  }

  // Leading wicket taker.
  if (
    /^who (?:has taken|took|has got) the most wickets$/.test(q) ||
    /^(?:(?:who is|who's) (?:the )?)?(?:top|leading|highest) wicket[ -]taker$/.test(q)
  ) {
    const leaders = context.leaders.topWicketTakers;

    if (leaders.length === 0) {
      return "No bowler has taken a wicket yet.";
    }

    if (leaders.length === 1) {
      const player = leaders[0]!;

      return `${player.player} (${player.team}) leads with ${player.value} wicket${player.value === 1 ? "" : "s"}.`;
    }

    const names = leaders
      .map((player) => `${player.player} (${player.team})`)
      .join(", ");

    return `${names} are tied with ${leaders[0]!.value} wicket${leaders[0]!.value === 1 ? "" : "s"} each.`;
  }

  // Current score.
  if (
    /^(?:(?:what is|what's) (?:the )?)?(?:current|live) score$/.test(q) ||
    /^(?:what is|what's) the score$/.test(q) ||
    q === "score"
  ) {
    const innings = context.innings.find(
      (item) =>
        item.innings === context.match.currentInnings
    );

    if (!innings) {
      return "The match has not started yet.";
    }

    return `${innings.battingTeam} are ${innings.runs}/${innings.wickets} after ${innings.overs} overs.`;
  }

  // Current innings wickets.
  if (
    /^(?:how many wickets (?:have fallen|are down)|how many wickets)$/.test(q)
  ) {
    const innings = context.innings.find(
      (item) =>
        item.innings === context.match.currentInnings
    );

    if (!innings) {
      return "No wickets have fallen yet.";
    }

    return `${innings.battingTeam} have lost ${innings.wickets} wicket${innings.wickets === 1 ? "" : "s"} in the current innings.`;
  }

  // Target.
  if (
    /^(?:(?:what is|what's) (?:the )?)?target$/.test(q)
  ) {
    if (!context.chase) {
      return "The chase target has not been established yet.";
    }

    return `The target is ${context.chase.target} runs.`;
  }

  // Runs required.
  if (
    /^how many runs (?:are needed|are required|to win)$/.test(q) ||
    /^how many runs (?:do they|does the chasing team) need(?: to win)?$/.test(q)
  ) {
    if (!context.chase) {
      return "The second innings chase has not started yet.";
    }

    return `${context.chase.runsRequired} runs are required from ${context.chase.ballsRemaining} remaining legal balls.`;
  }

  // Match result.
  if (
    /^(?:who won|who won the match|what is the match result|match result)$/.test(q)
  ) {
    const result = context.result;

    if (!result) {
      return "The match is still in progress.";
    }

    if (result.type === "TIE") {
      return "The match ended in a tie.";
    }

    if (result.type === "WIN_BY_RUNS") {
      return `${result.winner} won by ${result.margin} runs.`;
    }

    if (result.type === "WIN_BY_WICKETS") {
      return `${result.winner} won by ${result.margin} wickets.`;
    }
  }

  // Unknown question: delegate to grounded AI.
  return null;
}
