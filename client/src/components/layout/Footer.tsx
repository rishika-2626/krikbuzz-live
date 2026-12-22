
import { Activity } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-app-border">
      <div
        className="mx-auto flex max-w-7xl flex-col
          gap-3 px-4 py-6 text-xs text-app-muted
          sm:flex-row sm:items-center
          sm:justify-between sm:px-6 lg:px-8"
      >
        <div className="flex items-center gap-2">
          <Activity
            size={15}
            className="text-app-primary"
            aria-hidden="true"
          />

          <span>
            Krikbuzz Live · 2026
          </span>
        </div>

        <p>
          Simulated cricket matches. Built for the love of the game.
        </p>
      </div>
    </footer>
  );
}
