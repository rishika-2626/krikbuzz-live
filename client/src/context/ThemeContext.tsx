import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference =
  | "light"
  | "dark"
  | "system";

type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (theme: ThemePreference) => void;
}

const STORAGE_KEY = "krikbuzz.theme";

const ThemeContext =
  createContext<ThemeContextValue | null>(null);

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
    "(prefers-color-scheme: dark)"
  ).matches
    ? "dark"
    : "light";
}

export function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [preference, setPreference] =
    useState<ThemePreference>(readPreference);

  const [systemTheme, setSystemTheme] =
    useState<ResolvedTheme>(getSystemTheme);

  const resolvedTheme =
    preference === "system"
      ? systemTheme
      : preference;

  useEffect(() => {
    const media = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    function handleChange(
      event: MediaQueryListEvent
    ) {
      setSystemTheme(
        event.matches ? "dark" : "light"
      );
    }

    media.addEventListener("change", handleChange);

    setSystemTheme(
      media.matches ? "dark" : "light"
    );

    return () => {
      media.removeEventListener(
        "change",
        handleChange
      );
    };
  }, []);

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

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      "useTheme must be used within ThemeProvider"
    );
  }

  return context;
}