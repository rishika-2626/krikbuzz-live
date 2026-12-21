import { useLiveMatch } from "./hooks/useLiveMatch";

export default function App() {
  const {
    match,
    loading,
    error,
    connectionStatus,
  } = useLiveMatch("demo");

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6 sm:p-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-emerald-400">
            Krikbuzz Live
          </h1>

          <span
            role="status"
            className={`rounded-full px-3 py-1 text-sm ${
              connectionStatus === "connected"
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-amber-500/15 text-amber-400"
            }`}
          >
            {connectionStatus === "connected"
              ? "● Connected"
              : connectionStatus}
          </span>
        </div>

        {loading && (
          <p className="mt-6 text-slate-400">
            Loading match...
          </p>
        )}

        {error && (
          <p className="mt-4 text-red-400" role="alert">
            {error}
          </p>
        )}

        {match && (
          <div className="mt-6 space-y-4">
            <h2 className="text-xl font-semibold">
              {match.teamA} vs {match.teamB}
            </h2>

            {match.innings.map((innings) => (
              <div
                key={innings.innings}
                className="rounded-xl bg-slate-900 p-5"
              >
                <p className="text-slate-400">
                  {innings.battingTeam}
                </p>

                <p className="mt-2 text-4xl font-bold tabular-nums">
                  {innings.score.runs}/{innings.score.wickets}
                </p>

                <p className="mt-1 text-sm text-slate-400">
                  {innings.score.overs} overs
                  {" · "}
                  CRR: {innings.score.runRate.toFixed(2)}
                </p>
              </div>
            ))}

            {match.lastBall && (
              <div className="rounded-xl border border-slate-800 p-4">
                <p className="text-sm text-slate-400">
                  Latest delivery
                </p>

                <p className="mt-2">
                  {match.lastBall.bowler} to{" "}
                  {match.lastBall.striker}
                </p>

                <p className="mt-1 font-semibold text-emerald-400">
                  {match.lastBall.wicketType
                    ? `Wicket — ${match.lastBall.wicketType}`
                    : `${match.lastBall.batRuns + match.lastBall.extraRuns} run(s)`}
                  {match.lastBall.extraType
                    ? ` (${match.lastBall.extraType})`
                    : ""}
                </p>
              </div>
            )}

            <p className="text-xs text-slate-500">
              Cycle: {match.cycle} | Sequence: {match.lastSeq}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}