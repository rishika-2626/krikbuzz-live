import { useState } from "react";
import { Activity, LogIn, LogOut, ShieldCheck, LoaderCircle, RefreshCw } from "lucide-react";
import ConnectionStatus from "../ui/ConnectionStatus";
import AuthModal from "../auth/AuthModal";
import { useAuth } from "../../context/AuthContext";
import ThemeToggle from "../ui/ThemeToggle";
interface HeaderProps {
  connectionStatus: string;
}

const sections = [
  ["Live", "live"],
  ["Predict", "predictions"],
  ["Scorecard", "scorecard"],
  ["Commentary", "commentary"],
  ["Leaderboard", "leaderboard"],
  ["Chat", "chat"],
  ["Ask AI", "ask-ai"],
];

export default function Header({ connectionStatus }: HeaderProps) {
  const { user, initializing, sessionError, isAdmin, logout, retrySession } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-app-border bg-app-bg/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6 lg:px-8">
          <a href="/" aria-label="Krikbuzz Live home" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <div className="flex size-7 items-center justify-center rounded-lg bg-app-primary text-app-bg sm:size-9">
              <Activity size={19} strokeWidth={2.5} aria-hidden="true" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight sm:text-xl">Krikbuzz<span className="text-app-primary">Live</span></span>
              <p className="hidden text-[10px] font-medium uppercase tracking-widest text-app-muted sm:block">Every ball. Every moment.</p>
            </div>
          </a>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <ConnectionStatus status={connectionStatus} />
            <ThemeToggle />
            {initializing ? (
              <span role="status" aria-label="Checking session" className="p-2 text-app-muted"><LoaderCircle size={18} aria-hidden="true" className="motion-safe:animate-spin" /></span>
            ) : user ? (
              <>
                <div className="flex min-w-0 items-center gap-2 sm:border-l sm:border-app-border sm:pl-3">
                  <div aria-hidden="true" className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-app-primary min-[400px]:flex">{user.name.trim().charAt(0).toUpperCase()}</div>
                  <div className="hidden min-w-0 sm:block">
                    <p className="max-w-32 truncate text-sm font-medium">{user.name}</p>
                    <p className="flex items-center gap-1 text-[10px] text-app-muted">{isAdmin && <ShieldCheck size={12} aria-hidden="true" />}{isAdmin ? "Administrator" : "Cricket fan"}</p>
                  </div>
                </div>
                <button type="button" onClick={logout} aria-label="Sign out" title="Sign out" className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-app-border text-app-muted hover:bg-app-elevated hover:text-app-danger"><LogOut size={17} aria-hidden="true" /></button>
              </>
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg bg-app-primary px-2 text-xs font-semibold text-app-bg hover:bg-emerald-300 sm:px-4 sm:text-sm"><LogIn size={15} aria-hidden="true" />Sign in</button>
            )}
          </div>
        </div>
        <nav aria-label="Match sections" className="relative border-t border-app-border">
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-6 lg:px-8">
            {sections.map(([label, id]) => (
              <a key={id} href={`#${id}`} className="shrink-0 whitespace-nowrap rounded-md px-3 py-2.5 text-xs font-medium text-app-muted hover:bg-app-elevated hover:text-app-primary focus-visible:text-app-primary">{label}</a>
            ))}
          </div>
        </nav>
        {sessionError && (
          <div className="border-t border-app-border">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-app-warning sm:px-6 lg:px-8">
              <p role="status">{sessionError}</p>
              <button type="button" onClick={retrySession} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-app-elevated"><RefreshCw size={13} aria-hidden="true" />Retry</button>
            </div>
          </div>
        )}
      </header>
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </>
  );
}
