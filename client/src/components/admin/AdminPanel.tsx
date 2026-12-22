
import { useRef, useState } from "react";

import {
  ShieldCheck,
  Play,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Activity,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../services/api";

import type {
  MatchSnapshot,
} from "../../types/match";

import type {
  SimulateResponse,
} from "../../types/admin";

interface AdminPanelProps {
  match: MatchSnapshot;
  connectionStatus: string;
}

export default function AdminPanel({
  match,
  connectionStatus,
}: AdminPanelProps) {
  const {
    isAdmin,
    initializing,
    authenticatedRequest,
  } = useAuth();

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [success, setSuccess] =
    useState<string | null>(null);

  const submittingRef = useRef(false);

  const connected =
    connectionStatus === "connected";

  // Guests and fans should never see
  // administrator controls.
  if (!isAdmin || initializing) {
    return null;
  }

  async function simulateDelivery() {
    if (
      !isAdmin ||
      !connected ||
      submittingRef.current
    ) {
      return;
    }

    submittingRef.current = true;

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const response =
        await authenticatedRequest<SimulateResponse>(
          `/matches/${encodeURIComponent(match.id)}/simulate`,
          {
            method: "POST",
          }
        );

      setSuccess(
        `Delivery #${response.ball.seq} simulated successfully.`
      );

      // Do not update the scoreboard here.
      // The shared WebSocket delivers the
      // authoritative match update.
    } catch (err) {
      if (err instanceof ApiError) {
        switch (err.status) {
          case 401:
            setError(
              "Your session has expired. Please sign in again."
            );
            break;

          case 403:
            setError(
              "Administrator permission is required."
            );
            break;

          case 404:
            setError("Match not found.");
            break;

          case 409:
            setError(
              "Another manual simulation is already in progress."
            );
            break;

          case 503:
            setError(
              "The simulator is temporarily unavailable."
            );
            break;

          default:
            setError(err.message);
        }
      } else {
        setError(
          "Unable to confirm simulation. Check the live match before retrying."
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="admin-panel-title"
      className="min-w-0 overflow-hidden
        rounded-2xl border border-amber-500/25
        bg-app-surface"
    >
      {/* Header */}
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10">
              <ShieldCheck
                size={22}
                className="text-app-warning"
                aria-hidden="true"
              />
            </div>

            <div>
              <h2
                id="admin-panel-title"
                className="text-lg font-semibold"
              >
                Admin controls
              </h2>

              <p className="mt-0.5 text-xs text-app-muted">
                Match simulation management
              </p>
            </div>
          </div>

          <span className="rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-xs font-semibold text-app-warning">
            Admin
          </span>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Simulation information */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-app-elevated p-3">
            <p className="text-xs text-app-muted">
              Simulator
            </p>

            <div className="mt-2 flex items-center gap-1.5">
              <Activity
                size={15}
                className="shrink-0 text-app-primary"
                aria-hidden="true"
              />

              <p className="text-sm font-semibold text-app-primary">
                Automatic mode
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-app-elevated p-3">
            <p className="text-xs text-app-muted">
              Match cycle
            </p>

            <p className="mt-1 text-xl font-bold tabular-nums">
              {match.cycle}
            </p>
          </div>

          <div className="rounded-xl bg-app-elevated p-3">
            <p className="text-xs text-app-muted">
              Latest sequence
            </p>

            <p className="mt-1 break-all text-xl font-bold tabular-nums">
              {match.lastSeq.toLocaleString()}
            </p>
          </div>

          <div className="rounded-xl bg-app-elevated p-3">
            <p className="text-xs text-app-muted">
              Configured interval
            </p>

            <p className="mt-1 text-xl font-bold tabular-nums">
              2s
            </p>
          </div>
        </div>

        {/* Connection warning */}
        {!connected && (
          <p
            role="status"
            className="rounded-lg bg-amber-500/10 p-3 text-xs text-app-warning"
          >
            Manual simulation is disabled
            until the live connection recovers.
          </p>
        )}

        {/* Success feedback */}
        {success && (
          <div
            role="status"
            className="flex items-start gap-2
              rounded-lg border border-emerald-500/20
              bg-emerald-500/10 p-3
              text-xs leading-relaxed
              text-app-primary"
          >
            <CheckCircle2
              size={17}
              className="shrink-0"
              aria-hidden="true"
            />

            <span>{success}</span>
          </div>
        )}

        {/* Error feedback */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2
              rounded-lg border border-red-500/20
              bg-red-500/10 p-3
              text-xs leading-relaxed
              text-app-danger"
          >
            <AlertCircle
              size={17}
              className="shrink-0"
              aria-hidden="true"
            />

            <span>{error}</span>
          </div>
        )}

        {/* Manual simulation action */}
        <button
          type="button"
          disabled={!connected || submitting}
          onClick={() => void simulateDelivery()}
          className="flex w-full items-center
            justify-center gap-2 rounded-xl
            bg-app-primary px-4 py-3
            text-sm font-semibold text-app-bg
            hover:bg-emerald-300
            disabled:opacity-40"
        >
          {submitting ? (
            <>
              <LoaderCircle
                size={18}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />

              Simulating delivery...
            </>
          ) : (
            <>
              <Play
                size={18}
                aria-hidden="true"
              />

              Simulate next delivery
            </>
          )}
        </button>

        <p className="text-xs leading-relaxed text-app-muted">
          Triggers one additional delivery through
          the simulation queue. The automatic
          simulator continues running normally.
          All connected viewers receive the update.
        </p>
      </div>
    </section>
  );
}
