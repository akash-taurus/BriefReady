/**
 * BriefReady — Client-side draft & theme persistence (K3a)
 * Owner: Keshav Bhandari (Frontend Lead)
 *
 * Strictly browser-only localStorage. Nothing is stored server-side.
 * Every load validates shape strictly — corrupt or outdated entries fail safely
 * to null (clean input state, never crash).
 */

import type { ChecklistItem } from "./copy";
import {
  JOBS_STORAGE_KEY,
  LEGACY_DRAFT_STORAGE_KEY,
  type BriefDraft,
  type BriefItem,
  type DiffKind,
  type JobChecklistItem,
  type JobRecord,
  type JobStatus,
  type JobWorkspace,
  type OutOfScopeItem,
  type ReplyDiff,
  type ReplyDiffRow,
  type Status,
} from "./types";

export const DRAFT_STORAGE_KEY = LEGACY_DRAFT_STORAGE_KEY;
export const THEME_STORAGE_KEY = "briefready:theme:v1";
export { JOBS_STORAGE_KEY };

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

const VALID_JOB_STATUSES: ReadonlySet<JobStatus> = new Set([
  "draft",
  "awaiting",
  "confirmed",
]);

function isValidJobChecklistItem(value: unknown): value is JobChecklistItem {
  return isValidChecklistItem(value);
}

function isValidOutOfScopeItem(value: unknown): value is OutOfScopeItem {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.id !== "string" || obj.id.length === 0) return false;
  if (typeof obj.value !== "string") return false;
  if (typeof obj.status !== "string" || !VALID_STATUSES.has(obj.status as Status)) {
    return false;
  }
  if (obj.sourceQuote !== null && typeof obj.sourceQuote !== "string") {
    return false;
  }
  if (obj.editedByUser !== undefined && typeof obj.editedByUser !== "boolean") {
    return false;
  }
  return true;
}

const VALID_DIFF_KINDS: ReadonlySet<DiffKind> = new Set([
  "answered",
  "clarified",
  "conflict",
  "still_open",
  "restated",
  "added",
]);

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isValidReplyDiffRow(value: unknown): value is ReplyDiffRow {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.itemId === "string" &&
    obj.itemId.length > 0 &&
    typeof obj.field === "string" &&
    typeof obj.kind === "string" &&
    VALID_DIFF_KINDS.has(obj.kind as DiffKind) &&
    typeof obj.beforeValue === "string" &&
    typeof obj.afterValue === "string" &&
    typeof obj.beforeStatus === "string" &&
    VALID_STATUSES.has(obj.beforeStatus as Status) &&
    typeof obj.afterStatus === "string" &&
    VALID_STATUSES.has(obj.afterStatus as Status) &&
    (obj.replyQuote === null || typeof obj.replyQuote === "string") &&
    (obj.conflictNote === null || typeof obj.conflictNote === "string") &&
    typeof obj.editedByUser === "boolean"
  );
}

export function isValidReplyDiff(value: unknown): value is ReplyDiff {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.replyText === "string" &&
    Array.isArray(obj.rows) &&
    obj.rows.every(isValidReplyDiffRow) &&
    isNonNegativeInt(obj.answered) &&
    isNonNegativeInt(obj.clarified) &&
    isNonNegativeInt(obj.conflicts) &&
    isNonNegativeInt(obj.stillOpen) &&
    Array.isArray(obj.items) &&
    obj.items.every(isValidBriefItem) &&
    Array.isArray(obj.outOfScope) &&
    obj.outOfScope.every(isValidOutOfScopeItem)
  );
}

export function isValidJobRecord(value: unknown): value is JobRecord {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.id !== "string" || obj.id.length === 0) return false;
  if (typeof obj.title !== "string") return false;
  if (typeof obj.status !== "string" || !VALID_JOB_STATUSES.has(obj.status as JobStatus)) {
    return false;
  }
  if (typeof obj.originalText !== "string") return false;
  if (!isStringArray(obj.replyTexts)) return false;
  if (obj.replyDraft !== undefined && typeof obj.replyDraft !== "string") {
    return false;
  }
  if (
    obj.replyDiff !== undefined &&
    obj.replyDiff !== null &&
    !isValidReplyDiff(obj.replyDiff)
  ) {
    return false;
  }
  if (!Array.isArray(obj.items) || !obj.items.every(isValidBriefItem)) return false;
  if (
    !Array.isArray(obj.checklist) ||
    !obj.checklist.every(isValidJobChecklistItem)
  ) {
    return false;
  }
  if (
    !Array.isArray(obj.outOfScope) ||
    !obj.outOfScope.every(isValidOutOfScopeItem)
  ) {
    return false;
  }
  if (!isStringArray(obj.questions)) return false;
  if (!isStringArray(obj.vagueTerms)) return false;
  if (!isStringArray(obj.missingFields)) return false;
  if (typeof obj.savedAt !== "string") return false;
  return true;
}

export function parseJobWorkspace(raw: string | null): JobWorkspace | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) return null;
  if (obj.activeJobId !== null && typeof obj.activeJobId !== "string") return null;
  if (!Array.isArray(obj.jobs) || !obj.jobs.every(isValidJobRecord)) return null;
  if (typeof obj.savedAt !== "string") return null;
  const activeJobId =
    obj.activeJobId !== null &&
    obj.jobs.some((job) => job.id === obj.activeJobId)
      ? obj.activeJobId
      : (obj.jobs[0]?.id ?? null);
  return {
    version: 1,
    activeJobId,
    jobs: obj.jobs,
    savedAt: obj.savedAt,
  };
}

export function createJobId(): string {
  return `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyJob(title = "Untitled job"): JobRecord {
  return {
    id: createJobId(),
    title,
    status: "draft",
    originalText: "",
    replyTexts: [],
    items: [],
    checklist: [],
    outOfScope: [],
    questions: [],
    vagueTerms: [],
    missingFields: [],
    savedAt: new Date().toISOString(),
  };
}

export function jobFromLegacyDraft(draft: StoredBriefDraft): JobRecord {
  return {
    id: createJobId(),
    title: "Migrated draft",
    status: "draft",
    originalText: draft.originalText,
    replyTexts: [],
    items: draft.items,
    checklist: draft.checklist ?? [],
    outOfScope: [],
    questions: draft.questions ?? [],
    vagueTerms: draft.vagueTerms ?? [],
    missingFields: draft.missingFields ?? [],
    savedAt: draft.savedAt,
  };
}

export function removeJobFromWorkspace(
  workspace: JobWorkspace,
  jobId: string
): JobWorkspace {
  const index = workspace.jobs.findIndex((job) => job.id === jobId);
  if (index < 0) return workspace;

  const jobs = workspace.jobs.filter((job) => job.id !== jobId);
  const deletedActive = workspace.activeJobId === jobId;
  const neighbor = jobs[Math.min(index, jobs.length - 1)] ?? null;

  return {
    version: 1,
    jobs,
    activeJobId: deletedActive ? (neighbor?.id ?? null) : workspace.activeJobId,
    savedAt: new Date().toISOString(),
  };
}

export function emptyWorkspace(): JobWorkspace {
  return {
    version: 1,
    activeJobId: null,
    jobs: [],
    savedAt: new Date().toISOString(),
  };
}

export function loadWorkspace(): JobWorkspace {
  if (typeof window === "undefined") return emptyWorkspace();
  try {
    const rawJobs = window.localStorage.getItem(JOBS_STORAGE_KEY);
    const parsed = parseJobWorkspace(rawJobs);
    if (rawJobs !== null && parsed === null) {
      window.localStorage.removeItem(JOBS_STORAGE_KEY);
    }
    if (parsed && parsed.jobs.length > 0) {
      return parsed;
    }

    const legacy = loadDraft();
    if (legacy && legacy.items.length > 0 && legacy.originalText.trim().length > 0) {
      const job = jobFromLegacyDraft(legacy);
      const migrated: JobWorkspace = {
        version: 1,
        activeJobId: job.id,
        jobs: [job],
        savedAt: new Date().toISOString(),
      };
      saveWorkspace(migrated);
      return migrated;
    }

    return parsed ?? emptyWorkspace();
  } catch {
    return emptyWorkspace();
  }
}

export function saveWorkspace(workspace: JobWorkspace): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      JOBS_STORAGE_KEY,
      JSON.stringify({
        ...workspace,
        version: 1,
        savedAt: new Date().toISOString(),
      }),
    );
    return true;
  } catch {
    return false;
  }
}
