/**
 * BriefReady — Quote-Verification Engine (Rules R1–R5)
 * Owner: Mayank Kumar Chauhan (Verification & Core Logic)
 *
 * NOTE: Temporary spec-exact drop-in implementation from
 * roles/05-Mayank-Kumar-Chauhan-Verification-and-Core-Logic.md so
 * POST /api/extract never ships unverified "confirmed" items. Pure
 * functions only (no I/O, no LLM, no secrets). Safe for Mayank to
 * replace/review cleanly without changing the API route contract.
 *
 * Limitation: a matching quote proves the words exist verbatim in the
 * original text, not that the AI interpreted them correctly. Quotes are
 * always returned beside each item for human review.
 */

import { normalize } from "./normalize";
import {
  UNRESOLVED_VALUE,
  type BriefItem,
  type ExtractResponse,
  type ExtractionResult,
  type RawBriefItem,
} from "./types";

/**
 * Vague / subjective lexicon v1 (confirm additions with Shikhar).
 * Matched with word boundaries, case-insensitively.
 */
export const VAGUE_TERMS = [
  "modern",
  "simple",
  "fast",
  "quickly",
  "ASAP",
  "soon",
  "premium",
  "basic",
  "good",
  "nice",
  "professional",
  "just a small",
] as const;

const MIN_QUOTE_LENGTH = 3;

const MONTH_PATTERN =
  /\b(january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b|\b(?:may\s+\d{1,2}|\d{1,2}\s+may|(?:by|in|during)\s+may|may\s+\d{4})\b/gi;

const WEEKDAY_PATTERN =
  /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;

const NUMBER_PATTERN = /\d+(?:[.,]\d+)*/g;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeNumberToken(raw: string): string {
  return raw.replace(/,/g, "");
}

function extractNumbers(text: string): string[] {
  const matches = normalize(text).match(NUMBER_PATTERN);
  return matches ? matches.map(normalizeNumberToken) : [];
}

function extractMonthStems(text: string): string[] {
  const matches = normalize(text).match(MONTH_PATTERN);
  if (!matches) return [];
  const stems = new Set<string>();
  for (const raw of matches) {
    const word = raw.match(/[a-z]+/g)?.find((w) => !["by", "in", "during"].includes(w));
    if (word) {
      stems.add(word.slice(0, 3));
    }
  }
  return Array.from(stems);
}

function extractWeekdays(text: string): string[] {
  const matches = normalize(text).match(WEEKDAY_PATTERN);
  return matches ? Array.from(new Set(matches)) : [];
}

/** Finds all vague terms from VAGUE_TERMS present in `text` (word-boundary). */
export function findVagueTerms(text: string): string[] {
  const normalized = normalize(text);
  const found: string[] = [];
  for (const term of VAGUE_TERMS) {
    const pattern = new RegExp(`\\b${escapeRegex(normalize(term))}\\b`, "i");
    if (pattern.test(normalized)) {
      found.push(term);
    }
  }
  return found;
}

/**
 * Checks whether a single numeric token appears as a standalone number in
 * normalized quote text (with commas ignored inside numbers so "1,000" matches
 * "1000", while "5" never matches inside "15" or "50").
 */
function quoteContainsNumber(normalizedQuote: string, numToken: string): boolean {
  const compactQuote = normalizedQuote.replace(/(\d),(\d)/g, "$1$2");
  const pattern = new RegExp(`(?<!\\d)${escapeRegex(numToken)}(?!\\d)`);
  return pattern.test(compactQuote);
}

/**
 * Rule R3: Every number, month, or weekday token appearing in `value` or
 * `numbersOrDates` must also appear in `sourceQuote`.
 */
function allNumbersAndDatesInQuote(
  item: RawBriefItem,
  normalizedQuote: string
): boolean {
  const combinedSource = [item.value, ...item.numbersOrDates].join(" ");
  const numbers = Array.from(new Set(extractNumbers(combinedSource)));
  for (const num of numbers) {
    if (!quoteContainsNumber(normalizedQuote, num)) {
      return false;
    }
  }

  const quoteMonths = new Set(extractMonthStems(normalizedQuote));
  for (const monthStem of extractMonthStems(combinedSource)) {
    if (!quoteMonths.has(monthStem)) {
      return false;
    }
  }

  const quoteWeekdays = new Set(extractWeekdays(normalizedQuote));
  for (const weekday of extractWeekdays(combinedSource)) {
    if (!quoteWeekdays.has(weekday)) {
      return false;
    }
  }

  return true;
}

function buildFallbackQuestion(item: BriefItem): string {
  const fieldLabel = item.field.trim();
  const lower = fieldLabel.toLowerCase();

  if (item.status === "unclear" && item.sourceQuote) {
    return `You mentioned "${item.sourceQuote}" — could you clarify what that specifically means for ${lower}?`;
  }
  if (lower.includes("page")) {
    return "How many pages or screens are included in scope?";
  }
  if (lower.includes("deadline") || lower.includes("timeline")) {
    return "What is the target deadline or launch date?";
  }
  if (lower.includes("content") || lower.includes("copy")) {
    return "Who will provide the text, images, and brand assets?";
  }
  if (lower.includes("audience")) {
    return "Who is the primary target audience for this project?";
  }
  if (lower.includes("definition of done") || lower === "done") {
    return "How will we confirm the project is complete and ready to sign off?";
  }
  if (lower.includes("budget") || lower.includes("price")) {
    return "What is your expected budget range for this project?";
  }
  return `Could you confirm the exact details for ${fieldLabel}?`;
}

function appendUnique(target: string[], candidate: string, seen: Set<string>): void {
  const trimmed = candidate.trim();
  if (!trimmed) return;
  const key = normalize(trimmed);
  if (seen.has(key)) return;
  seen.add(key);
  target.push(trimmed);
}

/**
 * Verifies a single RawBriefItem against the original client request using
 * rules R1–R5 in strict fail-closed order.
 */
export function verifyItem(item: RawBriefItem, originalText: string): BriefItem {
  const normalizedOriginal = normalize(originalText);
  const rawQuote = item.sourceQuote;

  // R5: Missing item with no quote stays explicitly Missing / "To be confirmed".
  if (rawQuote === null && item.proposedStatus === "missing") {
    return {
      id: item.id,
      field: item.field,
      value: UNRESOLVED_VALUE,
      status: "missing",
      sourceQuote: null,
      numbersOrDates: [],
    };
  }

  // R1: Empty, null (on non-missing claim), < 3 normalized chars, or no word chars.
  const normalizedQuote = rawQuote === null ? "" : normalize(rawQuote);
  if (
    normalizedQuote.length < MIN_QUOTE_LENGTH ||
    !/[a-z0-9]/.test(normalizedQuote)
  ) {
    return {
      id: item.id,
      field: item.field,
      value: UNRESOLVED_VALUE,
      status: "unverified",
      sourceQuote: null,
      numbersOrDates: [],
    };
  }

  // R2: Verbatim substring check (after deterministic normalisation).
  if (!normalizedOriginal.includes(normalizedQuote)) {
    return {
      id: item.id,
      field: item.field,
      value: UNRESOLVED_VALUE,
      status: "unverified",
      sourceQuote: null,
      numbersOrDates: [],
    };
  }

  // R3: Every number/date token in value / numbersOrDates must exist in the quote.
  if (!allNumbersAndDatesInQuote(item, normalizedQuote)) {
    return {
      id: item.id,
      field: item.field,
      value: UNRESOLVED_VALUE,
      status: "unverified",
      sourceQuote: null,
      numbersOrDates: [],
    };
  }

  // R4: Quote exists verbatim, but wording is vague/subjective (or proposed unclear).
  const hasVagueWording =
    item.proposedStatus === "unclear" ||
    findVagueTerms(item.value).length > 0 ||
    findVagueTerms(rawQuote ?? "").length > 0;

  if (hasVagueWording) {
    return {
      id: item.id,
      field: item.field,
      value: item.value,
      status: "unclear",
      sourceQuote: rawQuote,
      numbersOrDates: item.numbersOrDates,
    };
  }

  // Verified verbatim quote, all numbers/dates match, no vague wording.
  return {
    id: item.id,
    field: item.field,
    value: item.value,
    status: "confirmed",
    sourceQuote: rawQuote,
    numbersOrDates: item.numbersOrDates,
  };
}

/**
 * Verifies a full ExtractionResult against `originalText` and returns the
 * UI-safe ExtractResponse with final statuses, grounded vague terms, synced
 * missing fields, and prioritised client questions.
 */
export function verify(
  extraction: ExtractionResult,
  originalText: string
): ExtractResponse {
  const normalizedOriginal = normalize(originalText);
  const verifiedItems = extraction.items.map((item) =>
    verifyItem(item, originalText)
  );

  // Vague terms: always include lexicon matches from originalText, plus any
  // provider-reported terms that genuinely exist verbatim in originalText.
  const vagueTerms: string[] = [];
  const seenVague = new Set<string>();
  for (const term of findVagueTerms(originalText)) {
    appendUnique(vagueTerms, term, seenVague);
  }
  for (const term of extraction.vagueTerms) {
    const normTerm = normalize(term);
    if (normTerm.length >= 2 && normalizedOriginal.includes(normTerm)) {
      appendUnique(vagueTerms, term, seenVague);
    }
  }

  // Missing fields: preserve provider list + every missing/unverified item field.
  const missingFields: string[] = [];
  const seenMissing = new Set<string>();
  for (const field of extraction.missingFields) {
    appendUnique(missingFields, field, seenMissing);
  }
  for (const item of verifiedItems) {
    if (item.status === "missing" || item.status === "unverified") {
      appendUnique(missingFields, item.field, seenMissing);
    }
  }

  // Prioritised questions: keep provider questions when gaps exist, and ensure
  // every missing/unverified/unclear item generates at least one question.
  const openItems = verifiedItems.filter((item) => item.status !== "confirmed");
  const questions: string[] = [];
  const seenQuestions = new Set<string>();

  if (openItems.length > 0 || missingFields.length > 0) {
    for (const q of extraction.questions) {
      appendUnique(questions, q, seenQuestions);
    }

    const priorityOrder: BriefItem[] = [
      ...openItems.filter((i) => i.status === "missing"),
      ...openItems.filter((i) => i.status === "unverified"),
      ...openItems.filter((i) => i.status === "unclear"),
    ];

    for (const item of priorityOrder) {
      const normalizedField = normalize(item.field);
      const normalizedQuote = item.sourceQuote ? normalize(item.sourceQuote) : "";
      const coreKeyword = normalizedField.split(/[:/]/)[0]?.trim() ?? "";

      const alreadyCovered = questions.some((q) => {
        const nq = normalize(q);
        if (coreKeyword.length >= 4 && nq.includes(coreKeyword)) return true;
        if (normalizedQuote.length >= 3 && nq.includes(normalizedQuote)) return true;
        if (
          normalizedField.includes("definition of done") &&
          (nq.includes("'done'") || nq.includes('"done"') || nq.includes("sign-off") || nq.includes("sign off"))
        ) {
          return true;
        }
        return false;
      });

      if (!alreadyCovered) {
        appendUnique(questions, buildFallbackQuestion(item), seenQuestions);
      }
    }
  }

  return {
    items: verifiedItems,
    vagueTerms,
    missingFields,
    questions,
  };
}
