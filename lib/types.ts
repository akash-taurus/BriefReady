/**
 * BriefReady — shared data contract
 * Version: v1 (frozen 20 Dec 2026) · Owner: Akash Maheshwari (Team Lead & Architecture)
 *
 * This is the single source of truth for every role. Frontend, API, and
 * verification code import from here — never redefine these shapes locally.
 * Any change goes through Akash and is announced to the team the same hour.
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
