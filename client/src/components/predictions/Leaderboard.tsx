
import {
  useEffect,
  useState,
} from "react";

import {
  Trophy,
  Medal,
  RefreshCw,
  Users,
  AlertCircle,
} from "lucide-react";

import type {
  LeaderboardEntry,
} from "../../types/prediction";

import type {
  MatchSnapshot,
} from "../../types/match";

import {
  fetchLeaderboard,
} from "../../services/prediction.service";

import {
  getLeaderboardRefreshKey,
} from "../../utils/leaderboard";

import {
  useAuth,
} from "../../context/AuthContext";

interface LeaderboardProps {
  match: MatchSnapshot;
  connectionStatus: string;
}

function RankIndicator({
  rank,
}: {
  rank: number;
}) {
  const color =
    rank === 1
      ? "text-amber-800 dark:text-amber-400"
      : rank === 2
        ? "text-slate-600 dark:text-slate-300"
        : rank === 3
          ? "text-orange-800 dark:text-orange-400"
          : "text-app-muted";

  return (
    <div
      className={`flex w-8 shrink-0 flex-col items-center gap-0.5 ${color}`}
    >
      {rank <= 3 && (
        <Medal
          size={18}
          aria-hidden="true"
        />
      )}

      <span className="text-xs font-bold tabular-nums">
        #{rank}
      </span>
    </div>
  );
}

function LeaderboardRow({
  entry,
  currentUserId,
}: {
  entry: LeaderboardEntry;
  currentUserId?: string;
}) {
  const isCurrentUser =
    entry.userId === currentUserId;

  return (
    <li
      className={`flex items-center gap-3
        rounded-xl border p-3
        ${
          isCurrentUser
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-app-border bg-app-elevated/50"
        }`}
    >
      <RankIndicator rank={entry.rank} />

      <div
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-app-border text-sm font-bold text-app-muted"
      >
        {entry.name
          .trim()
          .charAt(0)
          .toUpperCase() || "?"}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="break-all text-sm font-semibold">
            {entry.name}
          </p>

          {isCurrentUser && (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-app-primary">
              YOU
            </span>
          )}
        </div>

        <p className="mt-1 text-[11px] text-app-muted">
          {entry.correctPredictions}/
          {entry.totalPredictions} correct
          {" · "}
          {entry.accuracy.toFixed(1)}%
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-xl font-bold tabular-nums text-app-primary">
          {entry.points}
        </p>

        <p className="text-[10px] text-app-muted">
          points
        </p>
      </div>
    </li>
  );
}

export default function Leaderboard({
  match,
  connectionStatus,
}: LeaderboardProps) {
  const { user } = useAuth();

  const [entries, setEntries] =
    useState<LeaderboardEntry[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [refreshCount, setRefreshCount] =
    useState(0);

  const [showAll, setShowAll] =
    useState(false);

  const [lastUpdated, setLastUpdated] =
    useState<Date | null>(null);

  const matchId = match.id;

  const refreshKey =
    getLeaderboardRefreshKey(match);

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadLeaderboard() {
      setLoading(true);
      setError(null);

      try {
        const response =
          await fetchLeaderboard(
            matchId,
            controller.signal
          );

        if (controller.signal.aborted) {
          return;
        }

        setEntries(response.leaderboard);
        setLastUpdated(new Date());
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Unable to load leaderboard."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadLeaderboard();

    return () => {
      controller.abort();
    };
  }, [
    matchId,
    refreshKey,
    refreshCount,
    connectionStatus,
  ]);

  const visibleEntries = showAll
    ? entries
    : entries.slice(0, 5);

  const currentUserEntry = entries.find(
    (entry) => entry.userId === user?.id
  );

  const currentUserVisible =
    visibleEntries.some(
      (entry) => entry.userId === user?.id
    );

  return (
    <section
      aria-labelledby="leaderboard-title"
      className="min-w-0 overflow-hidden rounded-2xl border border-app-border bg-app-surface"
    >
      {/* Header */}
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy
              size={21}
              className="text-app-warning"
              aria-hidden="true"
            />

            <h2
              id="leaderboard-title"
              className="text-lg font-semibold"
            >
              Leaderboard
            </h2>
          </div>

          <button
            type="button"
            aria-label="Refresh leaderboard"
            title="Refresh leaderboard"
            disabled={loading}
            onClick={() =>
              setRefreshCount((count) => count + 1)
            }
            className="rounded-lg border border-app-border p-2 text-app-muted hover:bg-app-elevated hover:text-app-primary disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={
                loading
                  ? "motion-safe:animate-spin"
                  : ""
              }
            />
          </button>
        </div>

        <p className="mt-2 text-xs text-app-muted">
          Rankings across all match cycles
        </p>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        {/* Initial loading */}
        {loading && !lastUpdated && (
          <div
            role="status"
            aria-label="Loading leaderboard"
            className="space-y-3"
          >
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="h-16 rounded-xl bg-app-elevated motion-safe:animate-pulse"
              />
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-app-danger"
          >
            <AlertCircle
              size={16}
              className="shrink-0"
              aria-hidden="true"
            />

            <span>{error}</span>
          </div>
        )}

        {/* Empty state */}
        {!loading &&
          !error &&
          entries.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-app-elevated">
                <Trophy
                  size={24}
                  className="text-app-muted"
                  aria-hidden="true"
                />
              </div>

              <p className="text-sm font-semibold">
                The leaderboard is empty
              </p>

              <p className="max-w-xs text-xs leading-relaxed text-app-muted">
                Make a prediction and earn points
                when the over is completed.
              </p>
            </div>
          )}

        {/* Rankings */}
        {entries.length > 0 && (
          <>
            <div className="flex items-center gap-1.5 text-xs text-app-muted">
              <Users
                size={14}
                aria-hidden="true"
              />

              {entries.length}{" "}
              {entries.length === 1
                ? "participant"
                : "participants"}
            </div>

            <ol className="space-y-2.5">
              {visibleEntries.map((entry) => (
                <LeaderboardRow
                  key={entry.userId}
                  entry={entry}
                  currentUserId={user?.id}
                />
              ))}
            </ol>

            {/* Current user's position */}
            {currentUserEntry &&
              !currentUserVisible && (
                <div className="border-t border-app-border pt-3">
                  <p className="mb-2 text-xs font-medium text-app-muted">
                    Your position
                  </p>

                  <ul>
                    <LeaderboardRow
                      entry={currentUserEntry}
                      currentUserId={user?.id}
                    />
                  </ul>
                </div>
              )}

            {entries.length > 5 && (
              <button
                type="button"
                aria-expanded={showAll}
                onClick={() =>
                  setShowAll((value) => !value)
                }
                className="w-full rounded-lg border border-app-border py-2.5 text-xs font-medium text-app-primary hover:bg-app-elevated"
              >
                {showAll
                  ? "Show top 5"
                  : `View all ${entries.length} participants`}
              </button>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-border px-4 py-3 text-[11px] text-app-muted sm:px-5">
        <span>
          Updates after each completed over
        </span>

        {lastUpdated && (
          <span>
            {loading
              ? "Updating..."
              : `Updated ${lastUpdated.toLocaleTimeString(
                  [],
                  {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  }
                )}`}
          </span>
        )}
      </div>
    </section>
  );
}
