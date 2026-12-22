
import { useState } from "react";

import {
  Target,
  LockKeyhole,
  CheckCircle2,
  Circle,
  LoaderCircle,
  AlertCircle,
  Trophy,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

import type {
  MatchSnapshot,
} from "../../types/match";

import type {
  PredictionBucket,
  PredictionTarget,
  PredictionResponse,
  Prediction,
} from "../../types/prediction";

import {
  getPredictionTarget,
  getPredictionTargetKey,
} from "../../utils/prediction";

import AuthModal from "../auth/AuthModal";

interface PredictionCardProps {
  match: MatchSnapshot;
  connectionStatus: string;
}

const BUCKETS: {
  value: PredictionBucket;
  label: string;
  description: string;
}[] = [
  {
    value: "0-5",
    label: "0–5 runs",
    description: "A quiet over",
  },
  {
    value: "6-10",
    label: "6–10 runs",
    description: "A balanced over",
  },
  {
    value: "11+",
    label: "11+ runs",
    description: "A high-scoring over",
  },
];

function PredictionForm({
  matchId,
  target,
  connected,
}: {
  matchId: string;
  target: PredictionTarget;
  connected: boolean;
}) {
  const {
    user,
    isFan,
    initializing,
    authenticatedRequest,
  } = useAuth();

  const [bucket, setBucket] =
    useState<PredictionBucket | null>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [prediction, setPrediction] =
    useState<Prediction | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const [locked, setLocked] =
    useState(false);

  const [authOpen, setAuthOpen] =
    useState(false);

  const disabled =
    !connected ||
    !isFan ||
    initializing ||
    submitting ||
    locked ||
    Boolean(prediction);

  async function handleSubmit() {
    if (!bucket || disabled) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response =
        await authenticatedRequest<PredictionResponse>(
          `/matches/${encodeURIComponent(matchId)}/predictions`,
          {
            method: "POST",
            body: JSON.stringify({
              innings: target.innings,
              over: target.over,
              bucket,
            }),
          }
        );

      const saved = response.prediction;

      if (
        saved.cycle !== target.cycle ||
        saved.innings !== target.innings ||
        saved.over !== target.over
      ) {
        setLocked(true);

        setError(
          "Your prediction was recorded, but the match advanced during submission."
        );

        return;
      }

      setPrediction(saved);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to submit prediction.";

      setError(message);

      if (
        message ===
          "You have already predicted this over" ||
        message ===
          "Predictions are locked for this over" ||
        message ===
          "Predictions are only open for the next upcoming over"
      ) {
        setLocked(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Upcoming over */}
      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-app-primary">
          Upcoming over
        </p>

        <p className="mt-2 text-3xl font-bold tabular-nums">
          Over {target.over + 1}
        </p>

        <p className="mt-1 text-xs text-app-muted">
          Innings {target.innings}
          {" · "}
          {target.battingTeam}
        </p>

        <p className="mt-1 text-xs text-app-muted">
          Match cycle {target.cycle}
        </p>
      </div>

      {/* Connection warning */}
      {!connected && (
        <p
          role="status"
          className="rounded-lg bg-amber-500/10 p-3 text-xs text-app-warning"
        >
          Reconnecting to the match.
          Predictions are temporarily disabled.
        </p>
      )}

      {/* Guest and admin states */}
      {!user && !initializing && (
        <div className="rounded-xl border border-app-border bg-app-elevated p-4">
          <p className="text-sm font-medium">
            Join the prediction challenge
          </p>

          <p className="mt-1 text-xs leading-relaxed text-app-muted">
            Sign in to predict upcoming overs
            and earn leaderboard points.
          </p>

          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="mt-3 rounded-lg bg-app-primary px-4 py-2 text-sm font-semibold text-app-bg hover:bg-emerald-300"
          >
            Sign in to predict
          </button>
        </div>
      )}

      {user && !isFan && (
        <p className="rounded-lg bg-app-elevated p-3 text-xs text-app-muted">
          Predictions are available to fan accounts.
        </p>
      )}

      {/* Bucket selection */}
      <fieldset
        disabled={disabled}
        className="space-y-2.5"
      >
        <legend className="mb-3 text-sm font-medium">
          How many runs will be scored?
        </legend>

        {BUCKETS.map((option) => {
          const selected =
            bucket === option.value;

          return (
            <label
              key={option.value}
              className={`flex items-center gap-3
                rounded-xl border p-3.5
                transition-colors
                ${
                  selected
                    ? "border-app-primary bg-emerald-500/10"
                    : "border-app-border bg-app-elevated"
                }
                ${
                  disabled
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer hover:border-app-primary/50"
                }
                focus-within:ring-2
                focus-within:ring-app-primary`}
            >
              <input
                type="radio"
                name="prediction-bucket"
                value={option.value}
                checked={selected}
                onChange={() =>
                  setBucket(option.value)
                }
                className="sr-only"
              />

              {selected ? (
                <CheckCircle2
                  size={20}
                  className="shrink-0 text-app-primary"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  size={20}
                  className="shrink-0 text-app-muted"
                  aria-hidden="true"
                />
              )}

              <div>
                <p className="text-sm font-semibold">
                  {option.label}
                </p>

                <p className="mt-0.5 text-xs text-app-muted">
                  {option.description}
                </p>
              </div>
            </label>
          );
        })}
      </fieldset>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs leading-relaxed text-app-danger"
        >
          <AlertCircle
            size={16}
            className="shrink-0"
            aria-hidden="true"
          />

          <span>{error}</span>
        </div>
      )}

      {/* Submission state */}
      {prediction ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4"
        >
          <div className="flex items-center gap-2 font-semibold text-app-primary">
            <CheckCircle2
              size={18}
              aria-hidden="true"
            />

            Prediction submitted!
          </div>

          <p className="mt-2 text-xs leading-relaxed text-app-muted">
            You predicted{" "}
            <span className="font-semibold text-app-text">
              {prediction.bucket} runs
            </span>
            . Points will be awarded after
            the over finishes.
          </p>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || !bucket}
          onClick={handleSubmit}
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
                size={17}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />

              Submitting...
            </>
          ) : locked ? (
            <>
              <LockKeyhole
                size={16}
                aria-hidden="true"
              />

              Prediction unavailable
            </>
          ) : (
            "Submit prediction"
          )}
        </button>
      )}

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
        />
      )}
    </>
  );
}

export default function PredictionCard({
  match,
  connectionStatus,
}: PredictionCardProps) {
  const { user } = useAuth();

  const target = getPredictionTarget(match);

  const connected =
    connectionStatus === "connected";

  return (
    <section
      aria-labelledby="prediction-title"
      className="min-w-0 overflow-hidden rounded-2xl border border-app-border bg-app-surface"
    >
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <Target
            size={21}
            className="text-app-primary"
            aria-hidden="true"
          />

          <h2
            id="prediction-title"
            className="text-lg font-semibold"
          >
            Predict the over
          </h2>
        </div>

        <p className="mt-2 text-xs text-app-muted">
          Predict runs. Earn points. Climb the rankings.
        </p>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {target ? (
          <PredictionForm
            key={`${user?.id ?? "guest"}:${getPredictionTargetKey(
              match.id,
              target
            )}`}
            matchId={match.id}
            target={target}
            connected={connected}
          />
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-app-elevated p-6 text-center">
            <LockKeyhole
              size={26}
              className="text-app-warning"
              aria-hidden="true"
            />

            <p className="text-sm font-semibold">
              Predictions temporarily closed
            </p>

            <p className="text-xs leading-relaxed text-app-muted">
              The final over is in progress.
              Predictions will reopen for the
              next innings or match cycle.
            </p>
          </div>
        )}

        {/* Scoring rules */}
        <div className="border-t border-app-border pt-4">
          <div className="mb-3 flex items-center gap-2">
            <Trophy
              size={15}
              className="text-app-warning"
              aria-hidden="true"
            />

            <p className="text-xs font-semibold">
              Scoring rules
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["+10", "Correct", "text-app-primary"],
              ["+3", "Adjacent", "text-app-warning"],
              ["0", "Incorrect", "text-app-muted"],
            ].map(([points, label, color]) => (
              <div
                key={label}
                className="rounded-lg bg-app-elevated p-2.5"
              >
                <p className={`text-lg font-bold ${color}`}>
                  {points}
                </p>

                <p className="mt-1 text-[10px] text-app-muted">
                  {label}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-3 text-xs leading-relaxed text-app-muted">
            One prediction per fan per over.
            Predictions lock when the over begins.
          </p>
        </div>
      </div>
    </section>
  );
}
