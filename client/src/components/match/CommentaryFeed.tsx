
import { useState } from "react";

import {
  MessageSquareText,
  Radio,
  Sparkles,
  Clock,
} from "lucide-react";

import type {
  BallEvent,
} from "../../types/match";

import {
  formatDeliveryNumber,
  getDeliveryLabel,
  getDeliveryColor,
  getDeliveryDescription,
} from "../../utils/cricket";

type CommentaryFilter =
  | "ALL"
  | "BOUNDARIES"
  | "WICKETS";

interface CommentaryFeedProps {
  balls: BallEvent[];
  connectionStatus: string;
}

const FILTERS: {
  value: CommentaryFilter;
  label: string;
}[] = [
  {
    value: "ALL",
    label: "All deliveries",
  },
  {
    value: "BOUNDARIES",
    label: "Boundaries",
  },
  {
    value: "WICKETS",
    label: "Wickets",
  },
];

function isBoundary(ball: BallEvent): boolean {
  return (
    ball.batRuns === 4 ||
    ball.batRuns === 6
  );
}

function getEventLabel(
  ball: BallEvent
): string | null {
  if (ball.wicketType) {
    return "WICKET";
  }

  if (ball.batRuns === 6) {
    return "SIX";
  }

  if (ball.batRuns === 4) {
    return "FOUR";
  }

  if (ball.extraType) {
    return ball.extraType.replace(/_/g, " ");
  }

  return null;
}

function getEventColor(
  ball: BallEvent
): string {
  if (ball.wicketType) {
    return "text-app-danger";
  }

  if (isBoundary(ball)) {
    return "text-app-primary";
  }

  if (ball.extraType) {
    return "text-app-warning";
  }

  return "text-app-muted";
}

function CommentaryItem({
  ball,
  latest,
}: {
  ball: BallEvent;
  latest: boolean;
}) {
  const eventLabel = getEventLabel(ball);

  return (
    <li
      className={`flex items-start gap-3
        border-b border-app-border
        px-4 py-4 last:border-b-0
        sm:px-5
        ${
          latest
            ? "bg-emerald-500/5"
            : ""
        }`}
    >
      {/* Delivery indicator */}
      <div className="flex w-11 shrink-0 flex-col items-center gap-1.5">
        <div
          aria-hidden="true"
          className={`flex size-10 items-center
            justify-center rounded-xl border
            text-sm font-bold tabular-nums
            ${getDeliveryColor(ball)}`}
        >
          {getDeliveryLabel(ball)}
        </div>

        <span className="text-xs font-medium tabular-nums text-app-muted">
          {formatDeliveryNumber(ball)}
        </span>

        <span className="sr-only">
          {getDeliveryDescription(ball)}
        </span>
      </div>

      {/* Commentary content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-app-text">
            {ball.bowler} to {ball.striker}
          </p>

          {eventLabel && (
            <span
              className={`text-[10px] font-bold
                tracking-wide ${getEventColor(ball)}`}
            >
              {eventLabel}
            </span>
          )}

          {latest && (
            <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-app-primary">
              LATEST
            </span>
          )}
        </div>

        <p className="mt-1.5 break-words text-sm leading-relaxed text-app-muted">
          {ball.commentary?.trim() ||
            getDeliveryDescription(ball)}
        </p>

        {ball.playerOut && (
          <p className="mt-2 text-xs font-medium text-app-danger">
            {ball.playerOut} dismissed
            {ball.wicketType
              ? ` · ${ball.wicketType
                  .replace(/_/g, " ")
                  .toLowerCase()}`
              : ""}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-app-muted">
          <span>
            Innings {ball.innings}
          </span>

          {ball.isFreeHit && (
            <>
              <span aria-hidden="true">·</span>

              <span className="font-medium text-app-warning">
                Free hit
              </span>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CommentaryFeed({
  balls,
  connectionStatus,
}: CommentaryFeedProps) {
  const [filter, setFilter] =
    useState<CommentaryFilter>("ALL");

  const connected =
    connectionStatus === "connected";

  const latestSeq =
    balls[balls.length - 1]?.seq;

  // Copy before reversing to avoid mutating
  // the authoritative match snapshot.
  const newestFirst = [...balls].reverse();

  const filteredBalls = newestFirst.filter(
    (ball) => {
      if (filter === "WICKETS") {
        return Boolean(ball.wicketType);
      }

      if (filter === "BOUNDARIES") {
        return isBoundary(ball);
      }

      return true;
    }
  );

  return (
    <section
      aria-labelledby="commentary-title"
      className="min-w-0 overflow-hidden rounded-2xl
        border border-app-border bg-app-surface"
    >
      {/* Header */}
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageSquareText
              size={20}
              className="text-app-primary"
              aria-hidden="true"
            />

            <h2
              id="commentary-title"
              className="text-lg font-semibold"
            >
              Live commentary
            </h2>
          </div>

          <span
            className={`inline-flex items-center
              gap-1.5 text-xs font-medium
              ${
                connected
                  ? "text-app-primary"
                  : "text-app-warning"
              }`}
          >
            {connected ? (
              <Radio
                size={14}
                aria-hidden="true"
              />
            ) : (
              <Clock
                size={14}
                aria-hidden="true"
              />
            )}

            {connected ? "Live" : "Paused"}
          </span>
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-xs text-app-muted">
          <Sparkles
            size={13}
            className="text-app-primary"
            aria-hidden="true"
          />

          AI-assisted ball-by-ball commentary
        </p>

        {/* Filters */}
        <div
          role="group"
          aria-label="Filter commentary"
          className="mt-4 flex flex-wrap gap-2"
        >
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`rounded-lg border
                px-3 py-2 text-xs font-medium
                transition-colors
                ${
                  filter === value
                    ? "border-emerald-500/30 bg-emerald-500/15 text-app-primary"
                    : "border-app-border bg-app-elevated text-app-muted hover:text-app-text"
                }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Delivery feed */}
      {filteredBalls.length > 0 ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Ball-by-ball commentary feed"
          className="max-h-[540px] overflow-y-auto
            overscroll-contain"
        >
          <ol>
            {filteredBalls.map((ball) => (
              <CommentaryItem
                key={`${ball.matchId}-${ball.seq}`}
                ball={ball}
                latest={ball.seq === latestSeq}
              />
            ))}
          </ol>
        </div>
      ) : (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-app-elevated">
            <MessageSquareText
              size={22}
              className="text-app-muted"
              aria-hidden="true"
            />
          </div>

          <p className="text-sm font-medium">
            {filter === "WICKETS"
              ? "No recent wickets"
              : filter === "BOUNDARIES"
                ? "No recent boundaries"
                : "Waiting for the first delivery"}
          </p>

          <p className="max-w-xs text-xs leading-relaxed text-app-muted">
            {filter === "ALL"
              ? "Commentary will appear automatically as the match progresses."
              : "No matching events in the recent deliveries."}
          </p>

          {filter !== "ALL" && (
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className="rounded-lg px-3 py-2
                text-xs font-medium
                text-app-primary hover:bg-app-elevated"
            >
              Show all deliveries
            </button>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-border px-4 py-3 text-xs text-app-muted sm:px-5">
        <span>
          Showing {filteredBalls.length} of{" "}
          {balls.length} recent deliveries
        </span>

        <span>
          Newest first
        </span>
      </div>
    </section>
  );
}
