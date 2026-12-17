"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "lucide-react";

type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "filmlink-theme";
const THEME_EVENT_NAME = "filmlink-theme-change";

/** Chưa chọn, hoặc còn lưu giá trị "system" của bản cũ, thì dùng giao diện sáng. */
function parseThemeMode(value: string | null | undefined): ThemeMode {
  return value === "dark" ? "dark" : "light";
}

function readStoredThemeMode(): ThemeMode {
  try {
    return parseThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseThemeMode(document.documentElement.dataset.theme);
  }
}

function applyThemeToDom(mode: ThemeMode) {
  document.documentElement.classList.toggle("dark", mode === "dark");
  document.documentElement.dataset.theme = mode;
}

function subscribeTheme(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT_NAME, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT_NAME, listener);
  };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore<ThemeMode>(
    subscribeTheme,
    readStoredThemeMode,
    () => "light",
  );

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  function toggleTheme() {
    const nextMode: ThemeMode = theme === "dark" ? "light" : "dark";
    applyThemeToDom(nextMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    } catch {
      // Visual preference still applies for this session if storage is unavailable.
    }
    window.dispatchEvent(new Event(THEME_EVENT_NAME));
  }

  const label = theme === "dark" ? "Bật giao diện sáng" : "Bật giao diện tối";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      data-theme-mode={theme}
      className="fixed right-4 top-4 z-50 inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:size-10"
    >
      {theme === "dark" ? (
        <MoonIcon aria-hidden="true" className="size-4" />
      ) : (
        <SunIcon aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}
