import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  Sparkles,
  Send,
  LoaderCircle,
  AlertCircle,
  Trash2,
  ShieldCheck,
  Mic,
  MicOff,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../services/api";

import type {
  AskResponse,
  AskExchange,
} from "../../types/ai";

import AuthModal from "../auth/AuthModal";
import {
  useSpeechRecognition,
} from "../../hooks/useSpeechRecognition";
interface AskAIProps {
  matchId: string;
  connectionStatus: string;
}

const MAX_QUESTION_LENGTH = 300;
const MAX_EXCHANGES = 20;

const SUGGESTED_QUESTIONS = [
  "Who is the top scorer?",
  "What is the current score?",
  "How many runs are needed to win?",
  "Who has taken the most wickets?",
  "What is the match result?",
];

export default function AskAI({
  matchId,
  connectionStatus,
}: AskAIProps) {
  const {
    user,
    isFan,
    initializing,
    authenticatedRequest,
  } = useAuth();

  const [question, setQuestion] =
    useState("");

  const [exchanges, setExchanges] =
    useState<AskExchange[]>([]);

  const [pendingQuestion, setPendingQuestion] =
    useState<string | null>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [authOpen, setAuthOpen] =
    useState(false);

  const [cooldownUntil, setCooldownUntil] =
    useState(0);

  const [now, setNow] =
    useState(Date.now());

  const scrollRef =
    useRef<HTMLDivElement>(null);

  const inputRef =
    useRef<HTMLTextAreaElement>(null);

  const submittingRef = useRef(false);

  const requestRef =
    useRef<AbortController | null>(null);

  const connected =
    connectionStatus === "connected";

  const cooldownSeconds = Math.max(
    0,
    Math.ceil(
      (cooldownUntil - now) / 1000
    )
  );

  const canAsk =
    isFan &&
    !initializing &&
    connected &&
    !submitting &&
    cooldownSeconds === 0;
  const {
    supported: voiceSupported,
    listening,
    error: voiceError,
    startListening,
    stopListening,
  } = useSpeechRecognition({
    enabled: canAsk,
    onTranscript: (transcript) => {
      setQuestion(transcript.slice(0, MAX_QUESTION_LENGTH));
    },
  });

  // Cancel pending requests when the
  // component is unmounted.
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  // Keep the latest exchange visible.
  useEffect(() => {
    const container = scrollRef.current;

    if (container) {
      container.scrollTop =
        container.scrollHeight;
    }
  }, [exchanges, pendingQuestion, error]);

  // Rate-limit countdown.
  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      return;
    }

    const timer = setInterval(() => {
      const timestamp = Date.now();

      setNow(timestamp);

      if (timestamp >= cooldownUntil) {
        setCooldownUntil(0);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldownUntil]);

  async function askQuestion(
    rawQuestion: string
  ) {
    const trimmed = rawQuestion.trim();

    if (
      !canAsk ||
      listening ||
      submittingRef.current ||
      !trimmed ||
      trimmed.length > MAX_QUESTION_LENGTH
    ) {
      return;
    }

    submittingRef.current = true;

    const controller =
      new AbortController();

    requestRef.current = controller;

    setSubmitting(true);
    setPendingQuestion(trimmed);
    setError(null);

    try {
      const response =
        await authenticatedRequest<AskResponse>(
          `/matches/${encodeURIComponent(matchId)}/ask`,
          {
            method: "POST",
            body: JSON.stringify({
              question: trimmed,
            }),
            signal: controller.signal,
          }
        );

      if (controller.signal.aborted) {
        return;
      }

      const exchange: AskExchange = {
        id: crypto.randomUUID(),
        question: trimmed,
        answer: response.answer,
        createdAt: new Date().toISOString(),
      };

      setExchanges((existing) =>
        [...existing, exchange]
          .slice(-MAX_EXCHANGES)
      );

      setQuestion("");
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }

      // Preserve the question for retry.
      setQuestion(trimmed);

      if (err instanceof ApiError) {
        switch (err.status) {
          case 429: {
            const timestamp = Date.now();

            setNow(timestamp);
            setCooldownUntil(
              timestamp + 60_000
            );

            setError(
              "You've reached the question limit. Please wait before asking again."
            );

            break;
          }

          case 503:
            setError(
              "The AI assistant is temporarily unavailable. Please try again shortly."
            );
            break;

          case 401:
            setError(
              "Your session has expired. Please sign in again."
            );
            break;

          case 403:
            setError(
              "The assistant is available to fan accounts."
            );
            break;

          default:
            setError(err.message);
        }
      } else {
        setError(
          "Unable to get an answer. Please check your connection and try again."
        );
      }
    } finally {
      if (
        requestRef.current === controller
      ) {
        requestRef.current = null;
        submittingRef.current = false;

        if (!controller.signal.aborted) {
          setSubmitting(false);
          setPendingQuestion(null);
        }
      }
    }
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    void askQuestion(question);
  }

  function selectQuestion(
    suggested: string
  ) {
    if (!user) {
      setAuthOpen(true);
      return;
    }

    setQuestion(suggested);
    inputRef.current?.focus();
  }

  return (
    <section
      aria-labelledby="ask-ai-title"
      className="min-w-0 overflow-hidden
        rounded-2xl border border-app-border
        bg-app-surface"
    >
      {/* Header */}
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
              <Sparkles
                size={22}
                className="text-app-primary"
                aria-hidden="true"
              />
            </div>

            <div>
              <h2
                id="ask-ai-title"
                className="text-lg font-semibold"
              >
                Ask Krikbuzz AI
              </h2>

              <p className="mt-0.5 text-xs text-app-muted">
                Your match intelligence assistant
              </p>
            </div>
          </div>

          {exchanges.length > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setExchanges([]);
                setError(null);
              }}
              aria-label="Clear question history"
              title="Clear question history"
              className="rounded-lg border
                border-app-border p-2
                text-app-muted
                hover:bg-app-elevated
                hover:text-app-danger
                disabled:opacity-40"
            >
              <Trash2
                size={16}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>

      {/* Suggested questions */}
      <div className="space-y-3 p-4 sm:p-5">
        <p className="text-xs font-semibold text-app-muted">
          Suggested questions
        </p>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map(
            (suggested) => (
              <button
                key={suggested}
                type="button"
                disabled={
                  submitting ||
                  listening ||
                  initializing ||
                  Boolean(user && !isFan)
                }
                onClick={() =>
                  selectQuestion(suggested)
                }
                className="rounded-lg border
                  border-app-border
                  bg-app-elevated px-3 py-2
                  text-xs leading-relaxed
                  text-app-muted
                  hover:border-app-primary/50
                  hover:text-app-primary
                  disabled:opacity-50"
              >
                {suggested}
              </button>
            )
          )}
        </div>
      </div>

      {/* Conversation history */}
      {(exchanges.length > 0 ||
        pendingQuestion ||
        error) && (
        <div
          ref={scrollRef}
          tabIndex={0}
          aria-label="AI question and answer history"
          className="max-h-96 space-y-5
            overflow-y-auto border-t
            border-app-border p-4 sm:p-5"
        >
          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            className="space-y-5"
          >
            {exchanges.map((exchange) => (
              <div
                key={exchange.id}
                className="space-y-3"
              >
                {/* User question */}
                <div className="flex justify-end">
                  <div className="max-w-[90%] rounded-xl rounded-tr-sm border border-emerald-500/15 bg-emerald-500/10 px-3 py-2.5">
                    <p className="mb-1 text-[10px] font-semibold text-app-primary">
                      You
                    </p>

                    <p className="whitespace-pre-wrap wrap-anywhere text-sm">
                      {exchange.question}
                    </p>
                  </div>
                </div>

                {/* Assistant answer */}
                <div className="flex items-start gap-2">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
                    <Sparkles
                      size={15}
                      className="text-app-primary"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm bg-app-elevated p-3">
                    <p className="mb-1.5 text-xs font-semibold text-app-primary">
                      Krikbuzz AI
                    </p>

                    <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">
                      {exchange.answer}
                    </p>

                    <p className="mt-3 text-[10px] text-app-muted">
                      Answer received at{" "}
                      {new Date(
                        exchange.createdAt
                      ).toLocaleTimeString(
                        [],
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        }
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ))}

            {/* Pending question */}
            {pendingQuestion && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <div className="max-w-[90%] rounded-xl bg-emerald-500/10 px-3 py-2.5">
                    <p className="whitespace-pre-wrap wrap-anywhere text-sm">
                      {pendingQuestion}
                    </p>
                  </div>
                </div>

                <div
                  role="status"
                  className="flex items-center gap-2 rounded-xl bg-app-elevated p-3 text-sm text-app-muted"
                >
                  <LoaderCircle
                    size={18}
                    className="shrink-0 motion-safe:animate-spin text-app-primary"
                    aria-hidden="true"
                  />

                  Checking match data...
                </div>
              </div>
            )}
          </div>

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
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-app-border p-4 sm:p-5">
        {initializing ? (
          <p
            role="status"
            className="text-center text-xs text-app-muted"
          >
            Checking your session...
          </p>
        ) : !user ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-app-muted">
              Sign in to ask questions about
              the live match.
            </p>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="w-full rounded-xl
                bg-app-primary px-4 py-2.5
                text-sm font-semibold
                text-app-bg hover:bg-emerald-300"
            >
              Sign in to ask
            </button>
          </div>
        ) : !isFan ? (
          <p className="text-center text-xs text-app-muted">
            The AI assistant is available
            to fan accounts.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-3"
          >
            {!connected && (
              <p
                role="status"
                className="rounded-lg bg-amber-500/10 p-3 text-xs text-app-warning"
              >
                Waiting for the live match
                connection to recover.
              </p>
            )}

            <label
              htmlFor="ai-question"
              className="sr-only"
            >
              Ask a question about the match
            </label>

            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                id="ai-question"
                value={question}
                onChange={(event) =>
                  setQuestion(event.target.value)
                }
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();

                    event.currentTarget.form
                      ?.requestSubmit();
                  }
                }}
                rows={2}
                maxLength={MAX_QUESTION_LENGTH}
                disabled={submitting || listening}
                placeholder={
                  listening
                    ? "Listening to your question..."
                    : "Ask anything about this match..."
                }
                aria-describedby="ai-question-hint"
                className="min-w-0 flex-1
                  resize-none rounded-xl
                  border border-app-border
                  bg-app-bg px-3 py-2.5
                  text-sm
                  placeholder:text-app-muted
                  focus:border-app-primary
                  disabled:opacity-60"
              />

              {voiceSupported && (
                <button
                  type="button"
                  disabled={!canAsk && !listening}
                  aria-label={listening ? "Stop voice input" : "Start voice input"}
                  aria-pressed={listening}
                  title={listening ? "Stop listening" : "Ask using your voice"}
                  onClick={() => {
                    if (listening) {
                      stopListening();
                    } else {
                      startListening();
                    }
                  }}
                  className={`flex size-11 shrink-0 items-center justify-center
                    rounded-xl border transition-colors disabled:opacity-40 ${
                      listening
                        ? "border-red-500/30 bg-red-500/10 text-app-danger"
                        : "border-app-border bg-app-elevated text-app-muted hover:border-app-primary hover:text-app-primary"
                    }`}
                >
                  {listening ? (
                    <MicOff size={19} className="motion-safe:animate-pulse" aria-hidden="true" />
                  ) : (
                    <Mic size={19} aria-hidden="true" />
                  )}
                </button>
              )}

              <button
                type="submit"
                disabled={
                  !canAsk || listening || !question.trim()
                }
                aria-label="Ask question"
                title="Ask question"
                className="flex size-11 shrink-0
                  items-center justify-center
                  rounded-xl bg-app-primary
                  text-app-bg hover:bg-emerald-300
                  disabled:opacity-40"
              >
                {submitting ? (
                  <LoaderCircle
                    size={19}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Send
                    size={19}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {listening && (
              <div role="status" className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-app-danger">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-red-500 motion-safe:animate-pulse" />
                Listening... Speak your question.
              </div>
            )}

            {voiceError && (
              <p role="status" className="text-xs leading-relaxed text-app-warning">
                {voiceError}
              </p>
            )}

            {voiceSupported && (
              <p className="text-[11px] leading-relaxed text-app-muted">
                Voice input uses your browser's speech recognition service.
                Review the recognized text before submitting.
              </p>
            )}

            <div
              id="ai-question-hint"
              className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-app-muted"
            >
              <span>
                Up to 3 questions per minute
              </span>

              <span className="tabular-nums">
                {question.length}/
                {MAX_QUESTION_LENGTH}
              </span>
            </div>

            {cooldownSeconds > 0 && (
              <p className="text-xs text-app-warning">
                Try again in {cooldownSeconds}s.
              </p>
            )}
          </form>
        )}
      </div>

      {/* Grounding notice */}
      <div className="flex items-start gap-2 border-t border-app-border bg-app-elevated/30 px-4 py-3 sm:px-5">
        <ShieldCheck
          size={15}
          className="mt-0.5 shrink-0 text-app-primary"
          aria-hidden="true"
        />

        <p className="text-[11px] leading-relaxed text-app-muted">
          Answers use recorded match data.
          AI may make mistakes, and match
          statistics may change after an answer
          is generated. Ask standalone questions.
        </p>
      </div>

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
        />
      )}
    </section>
  );
}
