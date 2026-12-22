
import { Activity } from "lucide-react";
import ConnectionStatus from "../ui/ConnectionStatus";

interface HeaderProps {
  connectionStatus: string;
}

export default function Header({
  connectionStatus,
}: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b
        border-app-border bg-app-bg/95
        backdrop-blur-xl"
    >
      <div
        className="mx-auto flex min-h-16
          max-w-7xl items-center justify-between
          gap-3 px-4 sm:px-6 lg:px-8"
      >
        <a
          href="/"
          aria-label="Krikbuzz Live home"
          className="flex shrink-0 items-center gap-2.5"
        >
          <div
            className="flex size-9 items-center
              justify-center rounded-xl
              bg-app-primary text-app-bg"
          >
            <Activity
              size={22}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </div>

          <div>
            <span
              className="text-lg font-bold
                tracking-tight text-app-text
                sm:text-xl"
            >
              Krikbuzz
              <span className="text-app-primary">
                Live
              </span>
            </span>

            <p
              className="hidden text-[10px]
                font-medium uppercase tracking-widest
                text-app-muted sm:block"
            >
              Every ball. Every moment.
            </p>
          </div>
        </a>

        <div className="flex items-center gap-3">
          <ConnectionStatus
            status={connectionStatus}
          />
        </div>
      </div>
    </header>
  );
}
