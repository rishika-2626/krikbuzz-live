import { Sun, Moon, Monitor } from "lucide-react";

import {
  useTheme,
  type ThemePreference,
} from "../../context/ThemeContext";

export default function ThemeToggle() {
  const {
    preference,
    setPreference,
  } = useTheme();

  const Icon =
    preference === "system"
      ? Monitor
      : preference === "dark"
        ? Moon
        : Sun;

  return (
    <div className="relative flex size-10 shrink-0 items-center justify-center rounded-lg border border-app-border text-app-muted hover:bg-app-elevated">
      <Icon
        size={18}
        aria-hidden="true"
      />

      <select
        aria-label="Colour theme"
        title="Change colour theme"
        value={preference}
        onChange={(event) =>
          setPreference(
            event.target.value as ThemePreference
          )
        }
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
    </div>
  );
}