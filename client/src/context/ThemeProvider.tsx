import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  ThemeContext,
  type ThemePreference,
  type ResolvedTheme,
} from "./ThemeContext";

const STORAGE_KEY = "krikbuzz.theme";

const SYSTEM_THEME_QUERY =
  "(prefers-color-scheme: dark)";

function readPreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (
      saved === "light" ||
      saved === "dark" ||
      saved === "system"
    ) {
      return saved;
    }
  } catch {
    // Storage may be unavailable.
  }

  return "system";
}

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia(
    SYSTEM_THEME_QUERY
  ).matches
    ? "dark"
    : "light";
}

function subscribeToSystemTheme(
  callback: () => void
): () => void {
  const media = window.matchMedia(
    SYSTEM_THEME_QUERY
  );

  media.addEventListener("change", callback);

  return () => {
    media.removeEventListener(
      "change",
      callback
    );
  };
}

export function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [preference, setPreference] =
    useState<ThemePreference>(readPreference);

  const systemTheme = useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemTheme
  );

  const resolvedTheme =
    preference === "system"
      ? systemTheme
      : preference;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme =
      resolvedTheme;

    const themeColor = document.querySelector(
      'meta[name="theme-color"]'
    );

    themeColor?.setAttribute(
      "content",
      resolvedTheme === "dark"
        ? "#080d16"
        : "#f7f8f5"
    );
  }, [resolvedTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        preference
      );
    } catch {
      // Theme still works without persistence.
    }
  }, [preference]);

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        setPreference,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}