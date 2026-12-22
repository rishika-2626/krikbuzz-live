
import type {
  BallEvent,
  MatchResult,
} from "../types/match";

export function getTeamInitials(
  team: string
): string {
  return team
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatDeliveryNumber(
  ball: BallEvent
): string {
  return `${ball.over}.${ball.ball + 1}`;
}

export function formatOverNumber(
  overIndex: number
): number {
  return overIndex + 1;
}

export function formatResult(
  result: MatchResult
): string {
  if (result.type === "TIE") {
    return "Match tied";
  }

  const unit =
    result.type === "WIN_BY_RUNS"
      ? "run"
      : "wicket";

  return `${result.winner} won by ${result.margin} ${unit}${
    result.margin === 1 ? "" : "s"
  }`;
}

export function getDeliveryLabel(
  ball: BallEvent
): string {
  if (ball.wicketType) {
    return "W";
  }

  switch (ball.extraType) {
    case "WIDE":
      return ball.extraRuns === 1
        ? "Wd"
        : `${ball.extraRuns}Wd`;

    case "NO_BALL":
      return ball.batRuns === 0 &&
        ball.extraRuns === 1
        ? "Nb"
        : `${ball.batRuns + ball.extraRuns}Nb`;

    case "BYE":
      return `${ball.extraRuns}B`;

    case "LEG_BYE":
      return `${ball.extraRuns}Lb`;

    default:
      return String(ball.batRuns);
  }
}

export function getDeliveryDescription(
  ball: BallEvent
): string {
  const totalRuns =
    ball.batRuns + ball.extraRuns;

  const parts = [
    `Innings ${ball.innings}`,
    `delivery ${formatDeliveryNumber(ball)}`,
    `${ball.bowler} to ${ball.striker}`,
    `${totalRuns} ${totalRuns === 1 ? "run" : "runs"}`,
  ];

  if (ball.extraType) {
    parts.push(
      ball.extraType.replace(/_/g, " ").toLowerCase()
    );
  }

  if (ball.wicketType) {
    parts.push(
      `wicket: ${ball.wicketType
        .replace(/_/g, " ")
        .toLowerCase()}`
    );

    if (ball.playerOut) {
      parts.push(`${ball.playerOut} dismissed`);
    }
  }

  if (ball.isFreeHit) {
    parts.push("free hit");
  }

  return parts.join(", ");
}

export function getDeliveryColor(
  ball: BallEvent
): string {
  if (ball.wicketType) {
    return "border-red-500/30 bg-red-500/15 text-app-danger";
  }

  if (ball.extraType) {
    return "border-amber-500/30 bg-amber-500/10 text-app-warning";
  }

  if (ball.batRuns === 6) {
    return "border-emerald-500/40 bg-emerald-500/25 text-emerald-300";
  }

  if (ball.batRuns === 4) {
    return "border-emerald-500/30 bg-emerald-500/10 text-app-primary";
  }

  return "border-app-border bg-app-elevated text-app-text";
}
