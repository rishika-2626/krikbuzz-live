
import { Wifi, WifiOff, RefreshCw } from "lucide-react";

interface ConnectionStatusProps {
  status: string;
}

export default function ConnectionStatus({
  status,
}: ConnectionStatusProps) {
  const connected = status === "connected";

  const reconnecting =
    status === "connecting" ||
    status === "reconnecting";

  const label = connected
    ? "Connected"
    : reconnecting
      ? "Connecting"
      : "Disconnected";

  const Icon = connected
    ? Wifi
    : reconnecting
      ? RefreshCw
      : WifiOff;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5
        rounded-full border px-2.5 py-1.5
        text-xs font-medium whitespace-nowrap
        ${
          connected
            ? "border-emerald-500/20 bg-emerald-500/10 text-app-primary"
            : "border-amber-500/20 bg-amber-500/10 text-app-warning"
        }`}
    >
      <Icon
        size={13}
        aria-hidden="true"
        className={
          reconnecting
            ? "motion-safe:animate-spin"
            : ""
        }
      />

      {label}
    </span>
  );
}
