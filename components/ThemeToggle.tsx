"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { loadTheme, saveTheme, type ThemeMode } from "@/lib/storage";

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
};

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const saved = loadTheme();
    const initial: ThemeMode =
      saved ??
      (document.documentElement.dataset.theme === "light" ? "light" : "dark");
    document.documentElement.dataset.theme = initial;
    setTheme(initial);

    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      document.documentElement.classList.remove("theme-transition");
    };
  }, []);

  const applyTheme = (next: ThemeMode) => {
    document.documentElement.dataset.theme = next;
    saveTheme(next);
    setTheme(next);
  };

  const toggle = () => {
    const root = document.documentElement;
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion) {
      applyTheme(next);
      return;
    }

    const doc = document as DocumentWithViewTransition;
    if (typeof doc.startViewTransition === "function") {
      doc.startViewTransition(() => {
        flushSync(() => {
          applyTheme(next);
        });
      });
      return;
    }

    // Fallback for browsers without startViewTransition: root crossfade
    root.classList.add("theme-transition");
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      root.classList.remove("theme-transition");
    }, 280);
    applyTheme(next);
  };

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className="nav-btn theme-toggle"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      <span key={theme} className="theme-icon-swap" aria-hidden="true">
        {isDark ? (
          <svg
            className="nav-icon"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1.5v1.2M8 13.3v1.2M1.5 8h1.2M13.3 8h1.2M3.4 3.4l.9.9M11.7 11.7l.9.9M12.6 3.4l-.9.9M4.3 11.7l-.9.9" />
          </svg>
        ) : (
          <svg
            className="nav-icon"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M13.2 9.8A5.5 5.5 0 0 1 6.2 2.8a5.5 5.5 0 1 0 7 7Z" />
          </svg>
        )}
      </span>
      <span className="theme-toggle-label">
        {isDark ? "Light mode" : "Dark mode"}
      </span>
    </button>
  );
}
