import { WifiOff, Clock3 } from "lucide-react";

interface OfflineBannerProps {
  lastUpdatedAt: number | null;
  usingSavedSnapshot: boolean;
  connectionStatus: string;
}

export default function OfflineBanner({
  lastUpdatedAt,
  usingSavedSnapshot,
  connectionStatus,
}: OfflineBannerProps) {
  if (
    connectionStatus === "connected" &&
    !usingSavedSnapshot
  ) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl
        border border-amber-500/25
        bg-amber-500/10 p-4"
    >
      <WifiOff
        size={20}
        className="mt-0.5 shrink-0 text-app-warning"
        aria-hidden="true"
      />

      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-app-warning">
          {connectionStatus === "disconnected"
            ? "You're offline or disconnected"
            : "Synchronizing live scores"}
        </p>

        <p className="text-xs leading-relaxed text-app-muted">
          {usingSavedSnapshot
            ? "Showing your last saved scorecard. Scores may be outdated."
            : "Showing the last received match data until the connection recovers."}
        </p>

        {lastUpdatedAt !== null && (
          <div className="flex items-center gap-1.5 pt-1 text-xs text-app-muted">
            <Clock3
              size={13}
              aria-hidden="true"
            />

            <span>
              Last updated:{" "}
              {new Date(lastUpdatedAt).toLocaleString()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}