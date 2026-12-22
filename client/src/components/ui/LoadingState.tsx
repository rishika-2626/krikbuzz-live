
export default function LoadingState() {
  return (
    <div
      role="status"
      aria-label="Loading live match"
      className="space-y-5"
    >
      <div
        aria-hidden="true"
        className="space-y-4 rounded-2xl border
          border-app-border bg-app-surface p-6
          motion-safe:animate-pulse"
      >
        <div className="h-4 w-32 rounded bg-app-elevated" />

        <div className="grid grid-cols-2 gap-6">
          {[0, 1].map((item) => (
            <div key={item} className="space-y-3">
              <div className="h-4 w-3/4 rounded bg-app-elevated" />
              <div className="h-12 w-2/3 rounded bg-app-elevated" />
              <div className="h-3 w-1/2 rounded bg-app-elevated" />
            </div>
          ))}
        </div>

        <div className="h-px bg-app-border" />

        <div className="h-4 w-2/3 rounded bg-app-elevated" />
      </div>

      <div
        aria-hidden="true"
        className="grid gap-5 lg:grid-cols-2
          motion-safe:animate-pulse"
      >
        {[0, 1].map((item) => (
          <div
            key={item}
            className="h-56 rounded-2xl border
              border-app-border bg-app-surface"
          />
        ))}
      </div>

      <p className="text-center text-sm text-app-muted">
        Connecting to the live match...
      </p>
    </div>
  );
}
