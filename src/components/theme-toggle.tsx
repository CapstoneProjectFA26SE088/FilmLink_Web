"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";

type ThemeMode = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "filmlink-theme";
const THEME_EVENT_NAME = "filmlink-theme-change";

function parseThemeMode(value: string | null | undefined): ThemeMode {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

function readStoredThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    return parseThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseThemeMode(document.documentElement.dataset.theme);
  }
}

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", resolveIsDark(mode));
  document.documentElement.dataset.theme = mode;
}

function nextThemeMode(current: ThemeMode): ThemeMode {
  if (current === "system") return "light";
  if (current === "light") return "dark";
  return "system";
}

function subscribeTheme(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      applyThemeToDom(readStoredThemeMode());
      listener();
    }
  };
  const onCustomChange = () => {
    listener();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT_NAME, onCustomChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT_NAME, onCustomChange);
  };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore<ThemeMode>(
    subscribeTheme,
    readStoredThemeMode,
    () => "system",
  );

  useEffect(() => {
    applyThemeToDom(theme);
    if (theme !== "system" || typeof window.matchMedia !== "function") return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      applyThemeToDom("system");
    };
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => {
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, [theme]);

  function cycleTheme() {
    const nextMode = nextThemeMode(theme);
    applyThemeToDom(nextMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    } catch {
      // Visual preference still applies for this session if storage is unavailable.
    }
    window.dispatchEvent(new Event(THEME_EVENT_NAME));
  }

  const label =
    theme === "system"
      ? "Giao diện theo hệ thống (bấm để chuyển sang sáng)"
      : theme === "light"
        ? "Giao diện sáng (bấm để chuyển sang tối)"
        : "Giao diện tối (bấm để theo hệ thống)";

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={label}
      title={label}
      data-theme-mode={theme}
      className="fixed right-4 top-4 z-50 inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:size-10"
    >
      {theme === "system" ? (
        <MonitorIcon aria-hidden="true" className="size-4" />
      ) : theme === "light" ? (
        <SunIcon aria-hidden="true" className="size-4" />
      ) : (
        <MoonIcon aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}
