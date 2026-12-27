/**
 * BriefReady — shared data contract
 * Version: v1 item/extract contracts (frozen 20 Dec 2026)
 * Round 3 contracts frozen 25 Dec 2026
 * Owner: Akash Maheshwari (Team Lead & Architecture)
 *
 * This is the single source of truth for every role. Frontend, API, and
 * verification code import from here — never redefine these shapes locally.
 * Any change goes through Akash and is announced to the team the same hour.
 *
 * Round 3 storage stays in the browser (`localStorage` only). No accounts,
 * no database, no cloud sync.
 */

/** Final, verified status of an item (after Mayank's verification engine). */
export type Status = "confirmed" | "unclear" | "missing" | "unverified";

/** Status proposed by the LLM before verification. Never rendered directly. */
export type ProposedStatus = "confirmed" | "unclear" | "missing";

/** Display value used for unresolved fields. */
export const UNRESOLVED_VALUE = "To be confirmed" as const;

/** Human-readable labels. Always pair colour with icon + this text. */
export const STATUS_LABELS: Record<Status, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  unverified: "Unverified",
};

/**
 * One verified scope item (UI-facing).
 * - `confirmed`: `sourceQuote` was found verbatim in the original text.
 * - `unclear`: verified quote, but vague/subjective wording.
 * - `missing` / `unverified`: value is UNRESOLVED_VALUE, sourceQuote is null.
 */
export interface BriefItem {
  id: string;
  /** e.g. "Pages", "Deadline", "Deliverable: Landing page", "Feature: Contact form" */
  field: string;
  /** What the client said, or UNRESOLVED_VALUE when unresolved. */
  value: string;
  status: Status;
  /** Exact substring of the original request. Null only when missing/unverified. */
  sourceQuote: string | null;
  /** Every number/date token in `value` — cross-checked against sourceQuote (rule R3). */
  numbersOrDates: string[];
  /** Set true when the user edits the field inline in the UI. */
  editedByUser?: boolean;
}

/**
 * One raw item as produced by the extraction provider (Sudhanshu),
 * before verification. Mayank's engine converts these into BriefItem[].
 */
export interface RawBriefItem {
  id: string;
  field: string;
  value: string;
  proposedStatus: ProposedStatus;
  sourceQuote: string | null;
  numbersOrDates: string[];
}

/** Raw extraction result from a provider (Groq / Gemini / heuristic), pre-verification. */
export interface ExtractionResult {
  items: RawBriefItem[];
  vagueTerms: string[];
  missingFields: string[];
  questions: string[];
}

/** Request body for POST /api/extract. */
export interface ExtractRequest {
  originalText: string;
}

/** Successful response from POST /api/extract — always verified, safe to render. */
export interface ExtractResponse {
  items: BriefItem[];
  vagueTerms: string[];
  missingFields: string[];
  /** Prioritised questions built from unclear + missing items. */
  questions: string[];
  /**
   * Optional Round 3 addition (announced 26 Dec 2026). Existing clients may
   * ignore this field. Confirmed only with a verbatim quote.
   */
  outOfScope?: OutOfScopeItem[];
}

/**
 * Error response body from POST /api/extract.
 * HTTP status mapping: 400 too-short · 413 too-long · 502 provider/schema failure · 503 all providers down.
 */
export interface ExtractErrorResponse {
  error: string;
}

/** localStorage draft shape (browser-only storage, see lib/storage.ts). */
export interface BriefDraft {
  originalText: string;
  items: BriefItem[];
  savedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Round 3 contracts — frozen. Import from here; do not redefine locally.      */
/* -------------------------------------------------------------------------- */

/** Browser storage key for the Round 2 single draft. Migrate into the first job. */
export const LEGACY_DRAFT_STORAGE_KEY = "briefready:draft:v1" as const;

/** Browser storage key for the Round 3 multi-job workspace. */
export const JOBS_STORAGE_KEY = "briefready:jobs:v1" as const;

/** Job lifecycle. Colour + icon + text in the UI; never colour-only. */
export type JobStatus = "draft" | "awaiting" | "confirmed";

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  draft: "Draft",
  awaiting: "Awaiting reply",
  confirmed: "Confirmed",
};

/**
 * Deliverables checklist row stored on a job.
 * Structurally identical to `ChecklistItem` in `lib/copy.ts`.
 */
export interface JobChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  editedByUser?: boolean;
}

/**
 * One explicit out-of-scope line (for example "online ordering out of v1").
 * Confirmed only when `sourceQuote` is a verbatim substring of the source text.
 */
export interface OutOfScopeItem {
  id: string;
  value: string;
  status: Status;
  sourceQuote: string | null;
  editedByUser?: boolean;
}

/**
 * One saved client job. Browser-only. Clients never create accounts.
 *
 * Status guide:
 * - `draft`: brief in progress, questions not yet treated as sent
 * - `awaiting`: questions copied / waiting on the client reply
 * - `confirmed`: scope accepted; later client messages are scope additions
 */
export interface JobRecord {
  id: string;
  title: string;
  status: JobStatus;
  originalText: string;
  replyTexts: string[];
  replyDraft?: string;
  replyDiff?: ReplyDiff | null;
  items: BriefItem[];
  checklist: JobChecklistItem[];
  outOfScope: OutOfScopeItem[];
  questions: string[];
  vagueTerms: string[];
  missingFields: string[];
  savedAt: string;
}

/** Multi-job workspace persisted under `JOBS_STORAGE_KEY`. */
export interface JobWorkspace {
  version: 1;
  activeJobId: string | null;
  jobs: JobRecord[];
  savedAt: string;
}

/**
 * Diff row kind. Counts in `ReplyDiff` must equal the number of rows of each kind.
 * - `answered`: Missing / To be confirmed → Confirmed with a reply quote
 * - `clarified`: Unclear → Confirmed with a reply quote
 * - `conflict`: reply contradicts a Confirmed or `editedByUser` value
 * - `still_open`: still Missing / Unclear / Unverified after the reply
 * - `restated`: Confirmed restated; quote may update to the reply wording
 * - `added`: new scope from a reply or mid-project addition
 */
export type DiffKind =
  | "answered"
  | "clarified"
  | "conflict"
  | "still_open"
  | "restated"
  | "added";

/** User choice on a conflict row. The engine never applies this silently. */
export type ConflictChoice = "keep_current" | "accept_reply";

/** One row in the reply / scope-addition diff summary. */
export interface ReplyDiffRow {
  itemId: string;
  field: string;
  kind: DiffKind;
  beforeValue: string;
  afterValue: string;
  beforeStatus: Status;
  afterStatus: Status;
  /** Verbatim quote from the reply text. Null when the row has no reply quote. */
  replyQuote: string | null;
  /** Present only for `kind: "conflict"`. Example: You set X; client reply says Y. */
  conflictNote: string | null;
  editedByUser: boolean;
}

/**
 * Result of `diffBrief(existingItems, replyItems)`.
 * Produced by Mayank's pure engine; Keshav's UI renders it as-is.
 */
export interface ReplyDiff {
  replyText: string;
  rows: ReplyDiffRow[];
  answered: number;
  clarified: number;
  conflicts: number;
  stillOpen: number;
  items: BriefItem[];
  outOfScope: OutOfScopeItem[];
}
