
import {
  Radio,
  Trophy,
  Target,
  TrendingUp,
  Gauge,
} from "lucide-react";

import type {
  MatchSnapshot,
  InningsSnapshot,
} from "../../types/match";

import {
  getTeamInitials,
  formatResult,
  formatDeliveryNumber,
  getDeliveryColor,
  getDeliveryLabel,
} from "../../utils/cricket";

import RecentBalls from "./RecentBalls";

interface LiveScoreboardProps {
  match: MatchSnapshot;
  connectionStatus: string;
}

interface TeamScoreProps {
  team: string;
  innings?: InningsSnapshot;
  active: boolean;
  variant: "blue" | "amber";
  alignRight?: boolean;
}

function TeamScore({
  team,
  innings,
  active,
  variant,
  alignRight = false,
}: TeamScoreProps) {
  return (
    <div
      className={`min-w-0 flex-1 ${
        alignRight
          ? "text-right"
          : "text-left"
      }`}
    >
      <div
        className={`flex items-center gap-2 ${
          alignRight
            ? "flex-row-reverse"
            : "flex-row"
        }`}
      >
        <div
          aria-hidden="true"
          className={`flex size-8 shrink-0 items-center
            justify-center rounded-xl border
            text-sm font-bold sm:size-10
            sm:text-base
            ${
              variant === "blue"
                ? "border-blue-500/20 bg-blue-500/15 text-blue-800 dark:text-blue-300"
                : "border-amber-500/20 bg-amber-500/15 text-amber-800 dark:text-amber-300"
            }`}
        >
          {getTeamInitials(team)}
        </div>

        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold sm:text-base">
            {team}
          </h3>

          {active && (
            <span
              className="mt-1 inline-flex items-center
                gap-1.5 text-xs font-medium
                text-app-primary"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-app-primary"
              />

              Batting
            </span>
          )}
        </div>
      </div>

      {innings ? (
        <>
          <p
            className={`mt-2 text-3xl font-bold
              tracking-tight tabular-nums
              sm:text-4xl
              ${
                active
                  ? "text-app-primary"
                  : "text-app-text"
              }`}
          >
            {innings.score.runs}/
            {innings.score.wickets}
          </p>

          <p className="mt-1 text-sm text-app-muted tabular-nums">
            {innings.score.overs} overs
          </p>

          {innings.isComplete && (
            <p className="mt-1 text-xs text-app-muted">
              Innings complete
            </p>
          )}
        </>
      ) : (
        <div className="mt-2">
          <p className="text-3xl font-bold text-app-muted sm:text-4xl">
            —
          </p>

          <p className="mt-1 text-xs text-app-muted">
            Yet to bat
          </p>
        </div>
      )}
    </div>
  );
}

export default function LiveScoreboard({
  match,
  connectionStatus,
}: LiveScoreboardProps) {
  const isLive = match.status === "LIVE";

  const firstTeamInnings = match.innings.find(
    (innings) =>
      innings.battingTeam === match.teamA
  );

  const secondTeamInnings = match.innings.find(
    (innings) =>
      innings.battingTeam === match.teamB
  );

  const currentInnings = match.innings.find(
    (innings) =>
      innings.innings === match.currentInnings
  );

  const currentRunRate =
    currentInnings?.score.runRate ?? 0;

  const chase = match.chase;

  const chaseRuns =
    match.innings.find(
      (innings) => innings.innings === 2
    )?.score.runs ?? 0;

  const chaseProgress = chase
    ? Math.min(
        100,
        Math.max(
          0,
          (chaseRuns / chase.target) * 100
        )
      )
    : 0;

  const lastBall = match.lastBall;

  const matchStats = [
    {
      label: "Current RR",
      value: currentRunRate.toFixed(2),
      Icon: Gauge,
    },
    {
      label: "Required RR",
      value:
        chase?.requiredRunRate != null
          ? chase.requiredRunRate.toFixed(2)
          : "—",
      Icon: TrendingUp,
    },
    {
      label: "Target",
      value: chase
        ? String(chase.target)
        : "—",
      Icon: Target,
    },
  ];

  return (
    <section
      aria-labelledby="scoreboard-title"
      className="relative overflow-hidden rounded-2xl
        border border-app-border bg-app-surface"
    >
      <div className="h-1 bg-linear-to-r from-emerald-600 via-app-primary to-teal-500" />

      <div className="space-y-3 p-3 sm:space-y-4 sm:p-5">
        {/* Match metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center
                gap-1.5 rounded-full px-2 py-1
                text-xs font-semibold
                ${
                  isLive
                    ? "bg-emerald-500/10 text-app-primary"
                    : "bg-app-elevated text-app-muted"
                }`}
            >
              {isLive ? (
                <Radio
                  size={14}
                  aria-hidden="true"
                />
              ) : (
                <Trophy
                  size={14}
                  aria-hidden="true"
                />
              )}

              {isLive ? "LIVE" : "COMPLETED"}
            </span>

            <span className="text-xs text-app-muted">
              T20 · Simulated match
            </span>
          </div>

          <span className="text-xs text-app-muted">
            Innings {match.currentInnings} of 2
          </span>
        </div>

        <h2
          id="scoreboard-title"
          className="sr-only"
        >
          {match.teamA} versus {match.teamB}
          {" — Live scoreboard"}
        </h2>

        {/* Connection warning */}
        {connectionStatus !== "connected" && (
          <div
            role="status"
            className="rounded-lg border
              border-amber-500/20 bg-amber-500/5
              px-3 py-2 text-xs text-app-warning"
          >
            Live connection interrupted. Showing the
            latest available score.
          </div>
        )}

        {/* Team scores */}
        <div className="flex items-center gap-3 sm:gap-8">
          <TeamScore
            team={match.teamA}
            innings={firstTeamInnings}
            active={
              isLive &&
              firstTeamInnings?.innings ===
                match.currentInnings
            }
            variant="blue"
          />

          <span
            aria-hidden="true"
            className="shrink-0 rounded-full border
              border-app-border px-2 py-1
              text-xs font-medium text-app-muted"
          >
            VS
          </span>

          <TeamScore
            team={match.teamB}
            innings={secondTeamInnings}
            active={
              isLive &&
              secondTeamInnings?.innings ===
                match.currentInnings
            }
            variant="amber"
            alignRight
          />
        </div>

        {/* Result or chase information */}
        {match.result ? (
          <div
            role="status"
            className="flex items-center gap-3
              rounded-xl border border-emerald-500/20
              bg-emerald-500/10 p-3"
          >
            <Trophy
              size={22}
              className="shrink-0 text-app-primary"
              aria-hidden="true"
            />

            <div>
              <p className="text-xs text-app-muted">
                Match result
              </p>

              <p className="mt-1 font-semibold text-app-primary">
                {formatResult(match.result)}
              </p>
            </div>
          </div>
        ) : chase ? (
          <div className="space-y-2 rounded-xl bg-app-elevated p-3">
            <p className="text-sm font-semibold text-app-primary">
              {match.innings.find(
                (innings) => innings.innings === 2
              )?.battingTeam ?? match.teamB}{" "}
              need {chase.runsRequired}{" "}
              {chase.runsRequired === 1
                ? "run"
                : "runs"}{" "}
              from {chase.ballsRemaining}{" "}
              {chase.ballsRemaining === 1
                ? "ball"
                : "balls"}
            </p>

            <div
              role="progressbar"
              aria-label="Chase progress"
              aria-valuemin={0}
              aria-valuemax={chase.target}
              aria-valuenow={Math.min(
                chaseRuns,
                chase.target
              )}
              className="h-2 overflow-hidden rounded-full bg-app-border"
            >
              <div
                className="h-full rounded-full
                  bg-app-primary transition-[width]
                  duration-300"
                style={{
                  width: `${chaseProgress}%`,
                }}
              />
            </div>

            <div className="flex justify-between gap-2 text-xs text-app-muted">
              <span>
                {chaseRuns} runs scored
              </span>

              <span>
                Target: {chase.target}
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-app-elevated p-3">
            <p className="text-sm text-app-muted">
              {currentInnings
                ? `${currentInnings.battingTeam} are batting in the first innings.`
                : "Waiting for the match to begin."}
            </p>
          </div>
        )}

        {/* Key statistics */}
        <div className="grid grid-cols-3 divide-x divide-app-border">
          {matchStats.map(
            ({ label, value, Icon }) => (
              <div
                key={label}
                className="min-w-0 px-2 text-center"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <Icon
                    size={14}
                    className="hidden text-app-muted sm:block"
                    aria-hidden="true"
                  />

                  <p className="text-xs text-app-muted">
                    {label}
                  </p>
                </div>

                <p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">
                  {value}
                </p>
              </div>
            )
          )}
        </div>

        {/* Recent deliveries */}
        <div className="border-t border-app-border pt-3">
          <RecentBalls balls={match.recentBalls} />
        </div>

        {/* Latest delivery */}
        {lastBall && (
          <div
            className="flex items-start gap-3
              rounded-xl border border-app-border
              bg-app-bg/50 p-3"
          >
            <div
              className={`flex size-8 shrink-0
                items-center justify-center
                rounded-lg border text-sm
                font-bold
                ${getDeliveryColor(lastBall)}`}
              aria-hidden="true"
            >
              {getDeliveryLabel(lastBall)}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs text-app-muted">
                Latest delivery ·{" "}
                {formatDeliveryNumber(lastBall)}
              </p>

              <p className="mt-1 text-sm font-semibold">
                {lastBall.bowler} to{" "}
                {lastBall.striker}
              </p>

              <p className="mt-1 break-words text-sm leading-relaxed text-app-muted">
                {lastBall.commentary ??
                  `${lastBall.batRuns + lastBall.extraRuns} run(s)`}
              </p>
            </div>
          </div>
        )}

        {/* Match diagnostics */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-app-muted">
          <span>
            Match cycle {match.cycle}
          </span>

          <span className="tabular-nums">
            Delivery #{match.lastSeq}
          </span>
        </div>
      </div>
    </section>
  );
}
