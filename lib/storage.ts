/**
 * BriefReady — Client-side draft & theme persistence (K3a)
 * Owner: Keshav Bhandari (Frontend Lead)
 *
 * Strictly browser-only localStorage. Nothing is stored server-side.
 * Every load validates shape strictly — corrupt or outdated entries fail safely
 * to null (clean input state, never crash).
 */

import type { ChecklistItem } from "./copy";
import type { BriefDraft, BriefItem, Status } from "./types";

export const DRAFT_STORAGE_KEY = "briefready:draft:v1";
export const THEME_STORAGE_KEY = "briefready:theme:v1";

export type ThemeMode = "light" | "dark";

export interface StoredBriefDraft extends BriefDraft {
  questions?: string[];
  vagueTerms?: string[];
  missingFields?: string[];
  checklist?: ChecklistItem[];
}

const VALID_STATUSES: ReadonlySet<Status> = new Set([
  "confirmed",
  "unclear",
  "missing",
  "unverified",
]);

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

export function isValidBriefItem(value: unknown): value is BriefItem {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.id !== "string" || obj.id.length === 0) return false;
  if (typeof obj.field !== "string" || obj.field.length === 0) return false;
  if (typeof obj.value !== "string") return false;
  if (typeof obj.status !== "string" || !VALID_STATUSES.has(obj.status as Status)) {
    return false;
  }
  if (obj.sourceQuote !== null && typeof obj.sourceQuote !== "string") {
    return false;
  }
  if (!isStringArray(obj.numbersOrDates)) return false;
  if (obj.editedByUser !== undefined && typeof obj.editedByUser !== "boolean") {
    return false;
  }
  return true;
}

function isValidChecklistItem(value: unknown): value is ChecklistItem {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    obj.id.length > 0 &&
    typeof obj.label === "string" &&
    typeof obj.checked === "boolean" &&
    (obj.editedByUser === undefined || typeof obj.editedByUser === "boolean")
  );
}

/**
 * Pure validator for a parsed draft payload. Exported for unit testing.
 */
export function parseStoredDraft(raw: string | null): StoredBriefDraft | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;

  if (typeof obj.originalText !== "string") return null;
  if (typeof obj.savedAt !== "string") return null;
  if (!Array.isArray(obj.items) || !obj.items.every(isValidBriefItem)) return null;

  const draft: StoredBriefDraft = {
    originalText: obj.originalText,
    items: obj.items,
    savedAt: obj.savedAt,
  };

  if (isStringArray(obj.questions)) {
    draft.questions = obj.questions;
  }
  if (isStringArray(obj.vagueTerms)) {
    draft.vagueTerms = obj.vagueTerms;
  }
  if (isStringArray(obj.missingFields)) {
    draft.missingFields = obj.missingFields;
  }
  if (
    Array.isArray(obj.checklist) &&
    obj.checklist.every(isValidChecklistItem)
  ) {
    draft.checklist = obj.checklist;
  }

  return draft;
}

export function loadDraft(): StoredBriefDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    const draft = parseStoredDraft(raw);
    if (raw !== null && draft === null) {
      // Clear corrupt payload so the app starts cleanly next reload.
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    }
    return draft;
  } catch {
    return null;
  }
}

export function saveDraft(draft: StoredBriefDraft): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}

export function loadTheme(): ThemeMode | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: ThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors.
  }
}
