
import { useLiveMatch } from "./hooks/useLiveMatch";

import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import LoadingState from "./components/ui/LoadingState";
import ErrorState from "./components/ui/ErrorState";

export default function App() {
  const {
    match,
    loading,
    error,
    connectionStatus,
  } = useLiveMatch("demo");

  return (
    <div className="flex min-h-screen flex-col bg-app-bg text-app-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only
          focus:fixed focus:left-4 focus:top-4
          focus:z-50 focus:rounded-lg
          focus:bg-app-primary focus:px-4
          focus:py-2 focus:text-app-bg"
      >
        Skip to main content
      </a>

      <Header connectionStatus={connectionStatus} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl
          flex-1 px-4 py-6 sm:px-6
          sm:py-8 lg:px-8"
      >
        <div className="mb-6">
          <p
            className="text-xs font-semibold
              uppercase tracking-widest
              text-app-primary"
          >
            Match Centre
          </p>

          <h1
            className="mt-1 text-2xl font-bold
              tracking-tight sm:text-3xl"
          >
            Live Cricket
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Real-time scores, commentary and predictions.
          </p>
        </div>

        {loading && !match && <LoadingState />}

        {error && (
          <div className="mb-5">
            <ErrorState
              message={error}
              onRetry={
                !match
                  ? () => window.location.reload()
                  : undefined
              }
            />
          </div>
        )}

        {match && (
          <section
            aria-label="Live match scoreboard"
            className="rounded-2xl border
              border-app-border bg-app-surface
              p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center
                  gap-2 rounded-full px-3 py-1
                  text-xs font-semibold
                  ${
                    match.status === "LIVE"
                      ? "bg-emerald-500/10 text-app-primary"
                      : "bg-app-elevated text-app-muted"
                  }`}
              >
                {match.status === "LIVE" && (
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-app-primary"
                  />
                )}

                {match.status === "LIVE"
                  ? "LIVE"
                  : "COMPLETED"}
              </span>

              <span className="text-xs text-app-muted">
                Simulated T20 · Demo match
              </span>
            </div>

            <h2 className="mt-4 text-lg font-semibold sm:text-xl">
              {match.teamA} vs {match.teamB}
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {match.innings.map((innings) => (
                <div
                  key={innings.innings}
                  className="rounded-xl border
                    border-app-border bg-app-elevated p-4"
                >
                  <p className="text-sm text-app-muted">
                    {innings.battingTeam}
                  </p>

                  <p
                    className="mt-2 text-4xl font-bold
                      tracking-tight tabular-nums"
                  >
                    {innings.score.runs}/
                    {innings.score.wickets}
                  </p>

                  <p className="mt-2 text-sm text-app-muted">
                    {innings.score.overs} overs
                    {" · "}
                    CRR: {innings.score.runRate.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>

            {match.lastBall && (
              <div className="mt-5 border-t border-app-border pt-4">
                <p className="text-xs text-app-muted">
                  Latest delivery
                </p>

                <p className="mt-1 text-sm font-medium">
                  {match.lastBall.bowler} to{" "}
                  {match.lastBall.striker}
                </p>

                <p className="mt-1 text-sm text-app-primary">
                  {match.lastBall.commentary ??
                    `${match.lastBall.batRuns + match.lastBall.extraRuns} run(s)`}
                </p>
              </div>
            )}

            <p className="mt-4 text-xs text-app-muted">
              Cycle {match.cycle} · Sequence {match.lastSeq}
            </p>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
