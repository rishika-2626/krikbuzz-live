
import { useState } from "react";

import {
  Activity,
  LogIn,
  LogOut,
  ShieldCheck,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import ConnectionStatus from "../ui/ConnectionStatus";
import AuthModal from "../auth/AuthModal";

import {
  useAuth,
} from "../../context/AuthContext";

interface HeaderProps {
  connectionStatus: string;
}

export default function Header({
  connectionStatus,
}: HeaderProps) {
  const {
    user,
    initializing,
    sessionError,
    isAdmin,
    logout,
    retrySession,
  } = useAuth();

  const [authOpen, setAuthOpen] =
    useState(false);

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b
          border-app-border bg-app-bg/95
          backdrop-blur-xl"
      >
        <div
          className="mx-auto flex min-h-16
            max-w-7xl flex-wrap items-center
            justify-between gap-3 px-4 py-3
            sm:px-6 lg:px-8"
        >
          {/* Brand */}
          <a
            href="/"
            aria-label="Krikbuzz Live home"
            className="flex shrink-0 items-center gap-2.5"
          >
            <div className="flex size-9 items-center justify-center rounded-xl bg-app-primary text-app-bg">
              <Activity
                size={22}
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </div>

            <div>
              <span className="text-lg font-bold tracking-tight sm:text-xl">
                Krikbuzz
                <span className="text-app-primary">
                  Live
                </span>
              </span>

              <p className="hidden text-[10px] font-medium uppercase tracking-widest text-app-muted sm:block">
                Every ball. Every moment.
              </p>
            </div>
          </a>

          {/* Header actions */}
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <ConnectionStatus
              status={connectionStatus}
            />

            {initializing ? (
              <span
                role="status"
                aria-label="Checking session"
                className="p-2 text-app-muted"
              >
                <LoaderCircle
                  size={18}
                  aria-hidden="true"
                  className="motion-safe:animate-spin"
                />
              </span>
            ) : user ? (
              <>
                <div className="flex min-w-0 items-center gap-2 border-l border-app-border pl-3">
                  <div
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-app-primary"
                  >
                    {user.name
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="hidden min-w-0 sm:block">
                    <p className="max-w-32 truncate text-sm font-medium">
                      {user.name}
                    </p>

                    <p className="flex items-center gap-1 text-[10px] text-app-muted">
                      {isAdmin && (
                        <ShieldCheck
                          size={12}
                          aria-hidden="true"
                        />
                      )}

                      {isAdmin
                        ? "Administrator"
                        : "Cricket fan"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="rounded-lg border
                    border-app-border p-2.5
                    text-app-muted hover:bg-app-elevated
                    hover:text-app-danger"
                >
                  <LogOut
                    size={17}
                    aria-hidden="true"
                  />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center
                  gap-2 rounded-lg bg-app-primary
                  px-3 py-2 text-xs font-semibold
                  text-app-bg hover:bg-emerald-300
                  sm:px-4 sm:text-sm"
              >
                <LogIn
                  size={15}
                  aria-hidden="true"
                />

                Sign in
              </button>
            )}
          </div>
        </div>

        {sessionError && (
          <div className="border-t border-app-border">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-app-warning sm:px-6 lg:px-8">
              <p role="status">
                {sessionError}
              </p>

              <button
                type="button"
                onClick={retrySession}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-app-elevated"
              >
                <RefreshCw
                  size={13}
                  aria-hidden="true"
                />

                Retry
              </button>
            </div>
          </div>
        )}
      </header>

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
        />
      )}
    </>
  );
}
