import { useLiveMatch } from "./hooks/useLiveMatch";

import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";

import LoadingState from "./components/ui/LoadingState";
import ErrorState from "./components/ui/ErrorState";

import OfflineBanner from "./components/common/OfflineBanner";

import LiveScoreboard from "./components/match/LiveScoreboard";
import CommentaryFeed from "./components/match/CommentaryFeed";
import Scorecard from "./components/match/Scorecard";

import PredictionCard from "./components/predictions/PredictionCard";
import Leaderboard from "./components/predictions/Leaderboard";

import LiveChat from "./components/chat/LiveChat";
import AskAI from "./components/ai/AskAI";

import AdminPanel from "./components/admin/AdminPanel";

import { useAuth } from "./context/AuthContext";

export default function App() {
  const { user, isAdmin } = useAuth();

  const {
    match,
    loading,
    error,
    connectionStatus,

    lastUpdatedAt,
    usingSavedSnapshot,

    chatMessages,
    chatLoading,
    chatError,
    addChatMessage,
    retryChat,
  } = useLiveMatch("demo");

  // A restored snapshot must not be treated
  // as live until synchronization completes.
  const effectiveConnectionStatus =
    usingSavedSnapshot &&
    connectionStatus === "connected"
      ? "reconnecting"
      : connectionStatus;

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

      <Header
        connectionStatus={effectiveConnectionStatus}
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl
          flex-1 px-4 py-6 sm:px-6
          sm:py-8 lg:px-8"
      >
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-app-primary">
            Match Centre
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Live Cricket
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Real-time scores, commentary,
            predictions and AI-powered insights.
          </p>
        </div>

        {loading && !match && (
          <LoadingState />
        )}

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
          <div className="space-y-5">
            <OfflineBanner
              lastUpdatedAt={lastUpdatedAt}
              usingSavedSnapshot={usingSavedSnapshot}
              connectionStatus={effectiveConnectionStatus}
            />

            <div id="live" className="scroll-mt-40">
              <LiveScoreboard
                match={match}
                connectionStatus={effectiveConnectionStatus}
              />
            </div>

            {isAdmin && (
              <AdminPanel
                key={`${match.id}:${user?.id}`}
                match={match}
                connectionStatus={effectiveConnectionStatus}
              />
            )}

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
              <div className="min-w-0 space-y-5">
                <div
                  id="predictions"
                  className="scroll-mt-40"
                >
                  <PredictionCard
                    match={match}
                    connectionStatus={effectiveConnectionStatus}
                  />
                </div>

                <div
                  id="commentary"
                  className="scroll-mt-40"
                >
                  <CommentaryFeed
                    balls={match.recentBalls}
                    connectionStatus={effectiveConnectionStatus}
                  />
                </div>

                <div
                  id="chat"
                  className="scroll-mt-40"
                >
                  <LiveChat
                    key={`${match.id}:${user?.id ?? "guest"}`}
                    matchId={match.id}
                    messages={chatMessages}
                    loading={chatLoading}
                    error={chatError}
                    connectionStatus={effectiveConnectionStatus}
                    onMessageSent={addChatMessage}
                    onRetry={retryChat}
                  />
                </div>
              </div>

              <div className="min-w-0 space-y-5">
                <div
                  id="scorecard"
                  className="scroll-mt-40"
                >
                  <Scorecard
                    key={`${match.id}-${match.cycle}`}
                    match={match}
                  />
                </div>

                <div
                  id="leaderboard"
                  className="scroll-mt-40"
                >
                  <Leaderboard
                    key={match.id}
                    match={match}
                    connectionStatus={effectiveConnectionStatus}
                  />
                </div>

                <div
                  id="ask-ai"
                  className="scroll-mt-40"
                >
                  <AskAI
                    key={`${match.id}:${user?.id ?? "guest"}`}
                    matchId={match.id}
                    connectionStatus={effectiveConnectionStatus}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}