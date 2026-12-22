
import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export default function ErrorState({
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border
        border-red-500/20 bg-red-500/5 p-5"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          size={22}
          className="shrink-0 text-app-danger"
          aria-hidden="true"
        />

        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-app-danger">
            Unable to load live data
          </h2>

          <p className="mt-1 break-words text-sm text-app-muted">
            {message}
          </p>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center
                gap-2 rounded-lg border border-app-border
                bg-app-elevated px-4 py-2.5 text-sm
                font-medium hover:bg-app-border"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
