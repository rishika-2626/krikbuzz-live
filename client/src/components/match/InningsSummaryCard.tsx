import {
  useEffect,
  useState,
} from "react";

import {
  Sparkles,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

import {
  fetchInningsSummary,
} from "../../services/innings-summary.service";

import type {
  Innings,
} from "../../types/match";

import type {
  InningsSummary,
} from "../../types/innings-summary";

interface InningsSummaryCardProps {
  matchId: string;
  cycle: number;
  innings: Innings;
}

export default function InningsSummaryCard({
  matchId,
  cycle,
  innings,
}: InningsSummaryCardProps) {
  const [summary, setSummary] =
    useState<InningsSummary | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [retryCount, setRetryCount] =
    useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      setLoading(true);
      setError(null);
      setSummary(null);

      try {
        const response =
          await fetchInningsSummary(
            matchId,
            cycle,
            innings,
            controller.signal
          );

        if (controller.signal.aborted) {
          return;
        }

        const data = response.summary;

        if (
          data.matchId !== matchId ||
          data.cycle !== cycle ||
          data.innings !== innings ||
          !Array.isArray(data.highlights) ||
          data.highlights.length !== 3
        ) {
          throw new Error(
            "Invalid innings summary response"
          );
        }

        setSummary(data);
      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          "Unable to load innings highlights."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadSummary();

    return () => {
      controller.abort();
    };
  }, [
    matchId,
    cycle,
    innings,
    retryCount,
  ]);

  return (
    <section
      aria-label="Innings highlights"
      aria-busy={loading}
      className="border-t border-app-border
        p-4 sm:p-5"
    >
      <div className="rounded-xl border
        border-app-primary/20
        bg-app-primary/5 p-4">

        {/* Header */}

        <div className="flex flex-wrap
          items-center justify-between gap-3">

          <div className="flex items-center gap-2">
            <Sparkles
              size={18}
              className="shrink-0 text-app-primary"
              aria-hidden="true"
            />

            <h3 className="font-semibold">
              Innings highlights
            </h3>
          </div>

          {summary && (
            <span className="rounded-full
              border border-app-border
              bg-app-surface px-2.5 py-1
              text-xs font-medium text-app-muted">

              {summary.source === "AI"
                ? "AI-assisted"
                : "Stats-based"}
            </span>
          )}
        </div>

        {/* Loading */}

        {loading && (
          <div
            role="status"
            className="mt-4 flex items-center
              gap-2 text-sm text-app-muted"
          >
            <RefreshCw
              size={15}
              className="animate-spin
                motion-reduce:animate-none"
              aria-hidden="true"
            />

            Loading innings highlights...
          </div>
        )}

        {/* Error */}

        {!loading && error && (
          <div className="mt-4 space-y-3">
            <p
              role="status"
              className="text-sm text-app-muted"
            >
              {error}
            </p>

            <button
              type="button"
              onClick={() =>
                setRetryCount((count) => count + 1)
              }
              className="inline-flex items-center
                gap-2 rounded-lg border
                border-app-border bg-app-surface
                px-3 py-2 text-xs font-medium
                hover:border-app-primary"
            >
              <RefreshCw
                size={13}
                aria-hidden="true"
              />

              Try again
            </button>
          </div>
        )}

        {/* Highlights */}

        {!loading && summary && (
          <div className="mt-3">

            <p className="text-xs text-app-muted">
              {summary.battingTeam}
              {" · "}
              Innings {summary.innings}
            </p>

            <ol className="mt-4 space-y-3">
              {summary.highlights.map(
                (highlight, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0
                        items-center justify-center
                        rounded-md bg-app-primary/10
                        text-xs font-semibold
                        text-app-primary"
                    >
                      {index + 1}
                    </span>

                    <p className="text-sm
                      leading-relaxed text-app-text">
                      {highlight}
                    </p>
                  </li>
                )
              )}
            </ol>

            <div className="mt-4 flex items-start
              gap-2 border-t border-app-border
              pt-3 text-xs leading-relaxed
              text-app-muted">

              <ShieldCheck
                size={15}
                className="shrink-0 text-app-primary"
                aria-hidden="true"
              />

              <span>
                Based on verified innings statistics.
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}