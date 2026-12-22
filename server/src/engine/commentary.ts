
import type { Delivery } from "./cricket.types.js";

type CommentaryDelivery = Pick<
  Delivery,
  | "striker"
  | "bowler"
  | "batRuns"
  | "extraRuns"
  | "extraType"
  | "wicketType"
  | "playerOut"
>;

function formatRuns(runs: number): string {
  return `${runs} ${runs === 1 ? "run" : "runs"}`;
}

export function generateFallbackCommentary(
  delivery: CommentaryDelivery
): string {
  const {
    striker,
    bowler,
    batRuns,
    extraRuns,
    extraType,
    wicketType,
    playerOut,
  } = delivery;

  const prefix = `${bowler} to ${striker}.`;

  const parts: string[] = [];

  if (batRuns === 4) {
    parts.push("FOUR runs off the bat!");
  } else if (batRuns === 6) {
    parts.push("SIX runs off the bat!");
  } else if (batRuns > 0) {
    parts.push(`${formatRuns(batRuns)} off the bat.`);
  }

  switch (extraType) {
    case "WIDE":
      parts.push(
        `Wide ball. ${formatRuns(extraRuns)} in extras.`
      );
      break;

    case "NO_BALL":
      parts.push(
        `No-ball. ${formatRuns(extraRuns)} in extras.`
      );
      break;

    case "BYE":
      parts.push(
        `${extraRuns} ${extraRuns === 1 ? "bye" : "byes"}.`
      );
      break;

    case "LEG_BYE":
      parts.push(
        `${extraRuns} ${
          extraRuns === 1 ? "leg bye" : "leg byes"
        }.`
      );
      break;
  }

  if (wicketType && playerOut) {
    const dismissal = wicketType
      .toLowerCase()
      .replace(/_/g, " ");

    parts.push(
      `WICKET! ${playerOut} is out (${dismissal}).`
    );
  }

  if (parts.length === 0) {
    parts.push("Dot ball. No run.");
  }

  return `${prefix} ${parts.join(" ")}`;
}
