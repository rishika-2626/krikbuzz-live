
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  MessagesSquare,
  Send,
  ShieldCheck,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  ArrowDown,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../services/api";

import type {
  ChatMessage,
  ChatMessageResponse,
} from "../../types/chat";

import AuthModal from "../auth/AuthModal";

interface LiveChatProps {
  matchId: string;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  connectionStatus: string;
  onMessageSent: (message: ChatMessage) => void;
  onRetry: () => void;
}

const MAX_MESSAGE_LENGTH = 500;

function ChatMessageItem({
  message,
  currentUserId,
}: {
  message: ChatMessage;
  currentUserId?: string;
}) {
  const isOwnMessage =
    message.userId === currentUserId;

  const time = new Date(
    message.createdAt
  ).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <li className="flex items-start gap-2.5">
      <div
        aria-hidden="true"
        className={`flex size-8 shrink-0
          items-center justify-center
          rounded-full text-xs font-bold
          ${
            isOwnMessage
              ? "bg-emerald-500/15 text-app-primary"
              : "bg-app-border text-app-muted"
          }`}
      >
        {message.userName
          .trim()
          .charAt(0)
          .toUpperCase() || "?"}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
          <p
            className={`break-all text-xs font-semibold ${
              isOwnMessage
                ? "text-app-primary"
                : "text-app-text"
            }`}
          >
            {message.userName}

            {isOwnMessage && (
              <span className="ml-1 font-normal text-app-muted">
                (You)
              </span>
            )}
          </p>

          <time
            dateTime={message.createdAt}
            className="shrink-0 text-[10px] text-app-muted"
          >
            {time}
          </time>
        </div>

        <p
          className={`whitespace-pre-wrap
            wrap-anywhere rounded-xl px-3 py-2.5
            text-sm leading-relaxed
            ${
              isOwnMessage
                ? "border border-emerald-500/15 bg-emerald-500/10"
                : "bg-app-elevated"
            }`}
        >
          {message.text}
        </p>
      </div>
    </li>
  );
}

export default function LiveChat({
  matchId,
  messages,
  loading,
  error,
  connectionStatus,
  onMessageSent,
  onRetry,
}: LiveChatProps) {
  const {
    user,
    isFan,
    initializing,
    authenticatedRequest,
  } = useAuth();

  const [text, setText] = useState("");

  const [submitting, setSubmitting] =
    useState(false);

  const [submitError, setSubmitError] =
    useState<string | null>(null);

  const [authOpen, setAuthOpen] =
    useState(false);

  const [nearBottom, setNearBottom] =
    useState(true);

  const [cooldownUntil, setCooldownUntil] =
    useState(0);

  const [now, setNow] =
    useState(Date.now());

  const scrollRef =
    useRef<HTMLDivElement>(null);

  const submittingRef = useRef(false);

  const connected =
    connectionStatus === "connected";

  const cooldownSeconds = Math.max(
    0,
    Math.ceil((cooldownUntil - now) / 1000)
  );

  const canSend =
    connected &&
    isFan &&
    !initializing &&
    !submitting &&
    cooldownSeconds === 0;

  // Update the rate-limit countdown.
  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      return;
    }

    const timer = setInterval(() => {
      setNow(Date.now());
    }, 250);

    return () => clearInterval(timer);
  }, [cooldownUntil]);

  // Stop the countdown timer once it expires.
  useEffect(() => {
    if (
      cooldownUntil > 0 &&
      now >= cooldownUntil
    ) {
      setCooldownUntil(0);
    }
  }, [now, cooldownUntil]);

  function scrollToBottom() {
    const container = scrollRef.current;

    if (container) {
      container.scrollTop =
        container.scrollHeight;
    }
  }

  // Auto-scroll only if the reader is
  // already near the latest messages.
  useEffect(() => {
    if (nearBottom) {
      scrollToBottom();
    }
  }, [messages, nearBottom]);

  function handleScroll() {
    const container = scrollRef.current;

    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    setNearBottom(
      distanceFromBottom < 80
    );
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const messageText = text.trim();

    if (
      !canSend ||
      submittingRef.current ||
      !messageText ||
      messageText.length > MAX_MESSAGE_LENGTH
    ) {
      return;
    }

    submittingRef.current = true;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response =
        await authenticatedRequest<ChatMessageResponse>(
          `/matches/${encodeURIComponent(matchId)}/chat`,
          {
            method: "POST",
            body: JSON.stringify({
              text: messageText,
            }),
          }
        );

      // Merge the REST response with messages
      // received through WebSocket.
      onMessageSent(response.message);

      setText("");
      setNearBottom(true);
    } catch (err) {
      if (err instanceof ApiError) {
        switch (err.status) {
          case 422:
            setSubmitError(
              "Your message was rejected by moderation. Please keep the conversation respectful."
            );
            break;

          case 429: {
            const timestamp = Date.now();

            setNow(timestamp);
            setCooldownUntil(
              timestamp + 10_000
            );

            setSubmitError(
              "You're sending messages too quickly. Please wait before trying again."
            );
            break;
          }

          case 503:
            setSubmitError(
              "Chat moderation is temporarily unavailable. Please try again shortly."
            );
            break;

          case 401:
            setSubmitError(
              "Your session has expired. Please sign in again."
            );
            break;

          case 403:
            setSubmitError(
              "Only fan accounts can send messages."
            );
            break;

          default:
            setSubmitError(err.message);
        }
      } else {
        setSubmitError(
          "Unable to confirm delivery. Check the chat before retrying."
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="chat-title"
      className="min-w-0 overflow-hidden
        rounded-2xl border border-app-border
        bg-app-surface"
    >
      {/* Header */}
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <MessagesSquare
              size={21}
              className="text-app-primary"
              aria-hidden="true"
            />

            <h2
              id="chat-title"
              className="text-lg font-semibold"
            >
              Live fan chat
            </h2>
          </div>

          <span
            className={`flex items-center gap-1.5 text-xs ${
              connected
                ? "text-app-primary"
                : "text-app-warning"
            }`}
          >
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${
                connected
                  ? "bg-app-primary"
                  : "bg-app-warning"
              }`}
            />

            {connected
              ? "Connected"
              : "Reconnecting"}
          </span>
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-xs text-app-muted">
          <ShieldCheck
            size={14}
            aria-hidden="true"
          />

          Moderated community chat
        </p>
      </div>

      {/* History error */}
      {error && (
        <div
          role="alert"
          className="m-4 flex flex-wrap items-center
            justify-between gap-2 rounded-lg
            bg-red-500/10 p-3 text-xs
            text-app-danger"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1.5 font-medium"
          >
            <RefreshCw
              size={13}
              aria-hidden="true"
            />

            Retry
          </button>
        </div>
      )}

      {/* Message history */}
      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          tabIndex={0}
          aria-label="Chat message history"
          className="h-80 overflow-y-auto
            overscroll-contain p-4 sm:p-5"
        >
          {loading && messages.length === 0 ? (
            <div
              role="status"
              className="flex h-full flex-col
                items-center justify-center
                gap-3 text-app-muted"
            >
              <LoaderCircle
                size={24}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />

              <p className="text-xs">
                Loading messages...
              </p>
            </div>
          ) : messages.length === 0 ? (
            !error && (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <MessagesSquare
                  size={30}
                  className="text-app-muted"
                  aria-hidden="true"
                />

                <p className="text-sm font-semibold">
                  No messages yet
                </p>

                <p className="text-xs text-app-muted">
                  Start the conversation!
                </p>
              </div>
            )
          ) : (
            <ol
              role="log"
              aria-label="Live chat messages"
              aria-live="polite"
              aria-relevant="additions"
              className="space-y-4"
            >
              {messages.map((message) => (
                <ChatMessageItem
                  key={message.id}
                  message={message}
                  currentUserId={user?.id}
                />
              ))}
            </ol>
          )}
        </div>

        {!nearBottom && (
          <button
            type="button"
            onClick={() => {
              setNearBottom(true);
              scrollToBottom();
            }}
            className="absolute bottom-3 left-1/2
              flex -translate-x-1/2 items-center
              gap-1.5 whitespace-nowrap rounded-full
              border border-app-border bg-app-elevated
              px-3 py-2 text-xs font-medium
              text-app-primary shadow-lg"
          >
            <ArrowDown
              size={14}
              aria-hidden="true"
            />

            Latest messages
          </button>
        )}
      </div>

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
              Sign in to join the conversation.
            </p>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="w-full rounded-xl
                bg-app-primary px-4 py-2.5
                text-sm font-semibold text-app-bg
                hover:bg-emerald-300"
            >
              Sign in to chat
            </button>
          </div>
        ) : !isFan ? (
          <p className="text-center text-xs text-app-muted">
            Chat is read-only for administrator accounts.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-3"
          >
            {!connected && (
              <p
                role="status"
                className="rounded-lg bg-amber-500/10 p-2.5 text-xs text-app-warning"
              >
                Reconnecting. You can continue
                typing while we restore the connection.
              </p>
            )}

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2
                  rounded-lg bg-red-500/10
                  p-3 text-xs leading-relaxed
                  text-app-danger"
              >
                <AlertCircle
                  size={15}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <span>{submitError}</span>
              </div>
            )}

            <label
              htmlFor="chat-message"
              className="sr-only"
            >
              Chat message
            </label>

            <div className="flex items-end gap-2">
              <textarea
                id="chat-message"
                value={text}
                onChange={(event) =>
                  setText(event.target.value)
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
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={submitting}
                rows={2}
                placeholder="Share your thoughts..."
                aria-describedby="chat-hint"
                className="min-w-0 flex-1 resize-none
                  rounded-xl border border-app-border
                  bg-app-bg px-3 py-2.5 text-sm
                  placeholder:text-app-muted
                  focus:border-app-primary
                  disabled:opacity-60"
              />

              <button
                type="submit"
                disabled={
                  !canSend || !text.trim()
                }
                aria-label="Send message"
                title="Send message"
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

            <div
              id="chat-hint"
              className="flex flex-wrap items-center
                justify-between gap-2 text-[11px]
                text-app-muted"
            >
              <span>
                Keep it respectful.
              </span>

              <span className="tabular-nums">
                {text.length}/{MAX_MESSAGE_LENGTH}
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

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
        />
      )}
    </section>
  );
}
