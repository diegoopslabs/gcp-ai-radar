"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "color-scheme";
export const THEME_CHANGE_EVENT = "radar-color-scheme-change";

export function getResolvedColorScheme(): "light" | "dark" {
  if (typeof window === "undefined") {
    return "light";
  }
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  const content = meta?.getAttribute("content");
  if (content === "dark" || content === "light") {
    return content;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyMetaScheme(value: string | null): void {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta) {
    meta.setAttribute(
      "content",
      value === "light" || value === "dark" ? value : "light dark",
    );
  }
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT));
}

export function ThemeToggle() {
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        applyMetaScheme(event.newValue);
      }
    };

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      // Never remove a stored override when system preference changes;
      // simply notify listeners (e.g. Mermaid diagrams) so they re-resolve.
      window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT));
    };

    window.addEventListener("storage", onStorage);
    mediaQuery.addEventListener("change", onMediaChange);
    return () => {
      window.removeEventListener("storage", onStorage);
      mediaQuery.removeEventListener("change", onMediaChange);
    };
  }, []);

  const handleToggle = () => {
    const currentRendered = getResolvedColorScheme();
    const targetScheme = currentRendered === "dark" ? "light" : "dark";
    const systemScheme = window.matchMedia("(prefers-color-scheme: dark)")
      .matches
      ? "dark"
      : "light";

    if (targetScheme === systemScheme) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage restrictions; still apply theme to page.
      }
      applyMetaScheme(null);
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, targetScheme);
      } catch {
        // Ignore storage restrictions; still apply theme to page.
      }
      applyMetaScheme(targetScheme);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--radar-border)] bg-[var(--radar-surface)] text-[var(--radar-text-muted)] transition-colors hover:bg-[var(--radar-surface-hover)] hover:text-[var(--radar-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)]"
      title="Toggle color theme"
    >
      <span className="theme-icon-to-dark items-center justify-center">
        <Moon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Switch to dark theme</span>
      </span>
      <span className="theme-icon-to-light items-center justify-center">
        <Sun className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Switch to light theme</span>
      </span>
    </button>
  );
}
