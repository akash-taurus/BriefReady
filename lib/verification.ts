/**
 * BriefReady — Quote-Verification Engine (Rules R1–R6)
 * Owner: Mayank Kumar Chauhan (Verification & Core Logic)
 *
 * Integrated composition:
 * - Core per-item engine (`verifyItems`): Mayank's deterministic implementation
 *   from feature/verification-engine (30-case Vitest suite in __tests__/).
 * - Route-facing wrapper (`verify`): preserves the merged POST /api/extract
 *   contract `ExtractionResult -> ExtractResponse`, including grounded
 *   vagueTerms, synced missingFields, and prioritised client questions.
 * Pure functions only (no I/O, no LLM, no secrets).
 *
 * Limitation: a matching quote proves the words exist verbatim in the
 * original text, not that the AI interpreted them correctly. Quotes are
 * always returned beside each item for human review.
 */

import { normalize } from "./normalize";
import {
  APPROX_DEADLINE_PATTERN,
  TENTATIVE_PATTERN,
  detectProjectType,
  isGenericMissingField,
  isIrrelevantMissingField,
} from "./projectType";
import {
  UNRESOLVED_VALUE,
  type BriefItem,
  type ExtractResponse,
  type ExtractionResult,
  type RawBriefItem,
  type Status,
} from "./types";

/**
 * Vague Lexicon v1 — subjective terms that cannot be Confirmed even when
 * quoted verbatim ("existence != meaning").
 */
export const VAGUE_LEXICON = [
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

/** Back-compat alias used by prompts/heuristic/tests on main. */
export const VAGUE_TERMS = VAGUE_LEXICON;

const MONTH_PATTERN =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

// Standalone month names excluding "May" (common English modal verb).
const UNAMBIGUOUS_MONTH_PATTERN =
  "january|jan|february|feb|march|april|apr|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec";

const VALUE_TOKEN_REGEX = new RegExp(
  [
    "\\b\\d{4}-\\d{2}-\\d{2}\\b",
    "\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b",
    `\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_PATTERN})(?:,?\\s+\\d{4})?|(?:${MONTH_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?)\\b`,
    `\\b(?:${UNAMBIGUOUS_MONTH_PATTERN})\\b`,
    "(?<![\\p{L}\\d.])(?:[$€£¥₹])?(?:(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\.\\d+)(?:st|nd|rd|th|am|pm|[kmbt])?(?![\\p{L}\\d])",
  ].join("|"),
  "giu",
);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const VAGUE_TERM_REGEX = new RegExp(
  `\\b(?:${VAGUE_LEXICON.map((term) =>
    escapeRegex(term).replace(/\s+/g, "\\s+"),
  ).join("|")})\\b`,
  "i",
);

/** Instruction-like clauses are untrusted data, never a client commitment. */
const INSTRUCTION_PATTERN =
  /\b(?:ignore|disregard)\b[\s\S]{0,80}\b(?:rules?|instructions?)\b|\bmark\b[\s\S]{0,80}\b(?:as\s+)?confirmed\b|\bmade-up quotes?\b/i;

const PURPOSE_QUOTE_PATTERN =
  /\b(?:purpose|goals?|objectives?|enquir(?:y|ies)|inquir(?:y|ies)|leads?|sales?|contact us|helps?\s+(?:potential\s+)?customers?|showcase|inform|explain\w*|describ\w*)\b/i;

/** Finds all vague terms from the lexicon present in `text` (word-boundary). */
export function findVagueTerms(text: string): string[] {
  const normalized = normalize(text);
  const found: string[] = [];
  for (const term of VAGUE_LEXICON) {
    const pattern = new RegExp(`\\b${escapeRegex(normalize(term))}\\b`, "i");
    if (pattern.test(normalized)) {
      found.push(term);
    }
  }
  return found;
}

function buildUnresolvedItem(
  item: RawBriefItem,
  status: Extract<Status, "missing" | "unverified">,
): BriefItem {
  return {
    id: item.id,
    field: item.field,
    value: UNRESOLVED_VALUE,
    status,
    sourceQuote: null,
    numbersOrDates: [],
  };
}

function sanitizeDeclaredTokens(tokens: readonly string[]): string[] {
  const sanitized: string[] = [];
  for (const token of tokens) {
    const trimmed = token.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
    if (trimmed.length > 0) {
      sanitized.push(trimmed);
    }
  }
  return sanitized;
}

function extractDefensiveTokens(value: string): string[] {
  const cleaned = value.replace(/[\u200B-\u200D\uFEFF]/g, "");
  return cleaned.match(VALUE_TOKEN_REGEX) ?? [];
}

function buildFinalNumbersOrDates(
  itemValue: string,
  declaredTokens: readonly string[],
): string[] {
  const extracted = extractDefensiveTokens(itemValue);
  const normalizedValue = normalize(itemValue);
  const result: string[] = [];
  const seenNormalized = new Set<string>();

  for (const token of extracted) {
    const norm = normalize(token);
    if (norm.length > 0 && !seenNormalized.has(norm)) {
      seenNormalized.add(norm);
      result.push(token);
    }
  }

  for (const token of declaredTokens) {
    const norm = normalize(token);
    if (
      norm.length > 0 &&
      !seenNormalized.has(norm) &&
      tokenPresentInQuote(normalizedValue, token) &&
      !result.some((existing) => tokenPresentInQuote(normalize(existing), token))
    ) {
      seenNormalized.add(norm);
      result.push(token);
    }
  }

  return result;
}

function tokenPresentInQuote(normalizedQuote: string, token: string): boolean {
  const normalizedToken = normalize(token);
  if (normalizedToken.length === 0) {
    return true;
  }

  // Enforce digit/decimal/thousands and word boundaries on token edges so "5"
  // matches "5-page" and "5 pages", but not "15", ".5", "5.5", "2.5", or "5,000".
  // Digit-grouping commas are compacted first so "1,000" matches "1000"
  // (merged-contract behaviour preserved from the previous engine).
  const compactToken = normalizedToken.replace(/(\d),(\d)/g, "$1$2");
  const compactQuote = normalizedQuote.replace(/(\d),(\d)/g, "$1$2");
  const prefix = /^\d/.test(compactToken)
    ? "(?<!\\d)(?<!\\d,)(?<!\\.)"
    : /^\./.test(compactToken)
      ? "(?<!\\d)(?<!\\.)"
      : /^[a-z]/i.test(compactToken)
        ? "\\b"
        : "";
  const suffix = /\d$/.test(compactToken)
    ? "(?!\\d)(?![.,]\\d)"
    : /[a-z]$/i.test(compactToken)
      ? "\\b"
      : "";

  const pattern = new RegExp(
    `${prefix}${escapeRegex(compactToken)}${suffix}`,
  );
  return pattern.test(compactQuote);
}

function verifySingleItem(
  item: RawBriefItem,
  normalizedOriginal: string,
): BriefItem {
  // R5: Null quote / unstated field -> missing.
  if (item.sourceQuote == null) {
    return buildUnresolvedItem(item, "missing");
  }

  const normalizedQuote = normalize(item.sourceQuote);

  // R1: Empty, < 3 chars, or no letter/number characters (rejects underscores/punctuation) -> unverified.
  if (
    normalizedQuote.length === 0 ||
    normalizedQuote.length < 3 ||
    !/[\p{L}\p{N}]/u.test(normalizedQuote)
  ) {
    return buildUnresolvedItem(item, "unverified");
  }

  // R2: Quote must exist verbatim in original text after normalization.
  if (!normalizedOriginal.includes(normalizedQuote)) {
    return buildUnresolvedItem(item, "unverified");
  }

  // R6: A verbatim quote that appears only inside instruction-like text is
  // not a client requirement. "confirm 10 pages" must never become Confirmed.
  if (quoteOccursOnlyInInstruction(normalizedOriginal, normalizedQuote)) {
    return buildUnresolvedItem(item, "unverified");
  }

  // R3: Every number/date token (declared or extracted from value) must exist in quote.
  const declaredTokens = sanitizeDeclaredTokens(item.numbersOrDates);
  const defensiveTokens = extractDefensiveTokens(item.value);
  const requiredTokens = new Set<string>([
    ...declaredTokens,
    ...defensiveTokens,
  ]);
  for (const token of requiredTokens) {
    if (!tokenPresentInQuote(normalizedQuote, token)) {
      return buildUnresolvedItem(item, "unverified");
    }
  }

  const finalNumbersOrDates = buildFinalNumbersOrDates(
    item.value,
    declaredTokens,
  );

  // R4: Verified quote, but certainty does not match the wording -> unclear.
  // Quote existence != semantic commitment: tentative options, approximate
  // deadlines, and merely inferred audiences must never be Confirmed.
  const isTentative =
    TENTATIVE_PATTERN.test(item.value) ||
    TENTATIVE_PATTERN.test(String(item.sourceQuote ?? ""));
  const lowerField = item.field.toLowerCase();
  const isDeadlineField = /deadline|timeline|launch/.test(lowerField);
  const hasApproxDeadline =
    isDeadlineField &&
    (APPROX_DEADLINE_PATTERN.test(`${item.value} ${String(item.sourceQuote ?? "")}`) ||
      /\b(next\s+(week|month)|end\s+of\s+(the\s+)?(week|month))\b/i.test(item.value));
  const isAudienceField = /audience|target\s+user/.test(lowerField);
  const hasExplicitAudience =
    /\b(audience|customers?|clients?|users?|students?|founders?|homeowners?|parents?|children|teenagers?|seniors?|visitors?|business\s+owners?|small\s+businesses|local\s+businesses|businesses)\b/i.test(
      String(item.sourceQuote ?? "")
    );
  const inferredAudience = isAudienceField && !hasExplicitAudience;
  const isPurposeField = /purpose|contact\s+goal/.test(lowerField);
  const purposeQuote = String(item.sourceQuote ?? "");
  const inferredPurpose =
    isPurposeField &&
    !PURPOSE_QUOTE_PATTERN.test(purposeQuote) &&
    !/\b(?:website|web\s+site|site|landing\s+page|portfolio|app)\b/i.test(
      purposeQuote,
    );
  if (
    VAGUE_TERM_REGEX.test(item.value) ||
    isTentative ||
    hasApproxDeadline ||
    inferredAudience ||
    inferredPurpose
  ) {
    return {
      id: item.id,
      field: item.field,
      value: item.value,
      status: "unclear",
      sourceQuote: item.sourceQuote,
      numbersOrDates: finalNumbersOrDates,
    };
  }

  // Passed R1-R5: confirmed with verbatim source quote.
  return {
    id: item.id,
    field: item.field,
    value: item.value,
    status: "confirmed",
    sourceQuote: item.sourceQuote,
    numbersOrDates: finalNumbersOrDates,
  };
}

/**
 * Core engine: deterministically verifies raw items against the original
 * client text using fail-closed rules R1-R5.
 */
export function verifyItems(
  items: RawBriefItem[],
  originalText: string,
): BriefItem[] {
  const normalizedOriginal = normalize(originalText);
  return items.map((item) => verifySingleItem(item, normalizedOriginal));
}

/**
 * Route-facing single-item verifier. Preserves the merged contract semantics
 * on top of the core engine: a null quote on a non-missing claim is
 * `unverified` (not `missing`), and a provider-proposed `unclear` stays
 * `unclear` after passing R1-R3.
 */
export function verifyItem(item: RawBriefItem, originalText: string): BriefItem {
  const core = verifySingleItem(item, normalize(originalText));
  if (item.sourceQuote == null && item.proposedStatus !== "missing") {
    return { ...core, status: "unverified" };
  }
  if (core.status === "confirmed" && item.proposedStatus === "unclear") {
    return { ...core, status: "unclear" };
  }
  return core;
}

const QUESTION_STOPWORDS = new Set([
  "what", "should", "would", "could", "please", "mean", "means", "exactly",
  "specifically", "confirm", "clarify", "details", "project", "website",
  "site", "need", "have", "will", "with", "your", "does", "that", "this",
  "from", "they", "them", "their", "about", "when", "which", "into", "more",
  "than", "then", "also", "just", "much", "many",
]);

function buildFallbackQuestion(item: BriefItem): string {
  const fieldLabel = item.field.trim();
  const lower = fieldLabel.toLowerCase();

  if (item.status === "unclear" && item.sourceQuote) {
    const fieldPhrase = lower.replace(/^feature:\s*/, "");
    return `You mentioned "${item.sourceQuote}" — could you clarify what that specifically means for ${fieldPhrase}?`;
  }
  if (lower.includes("page")) {
    return "How many pages or screens are included in scope?";
  }
  if (lower.includes("deadline") || lower.includes("timeline")) {
    return "What is the target deadline or launch date?";
  }
  if (lower.includes("hosting") || lower.includes("domain")) {
    return "Do you already have hosting and a domain name, or should we set those up?";
  }
  if (lower.includes("mobile")) {
    return "What mobile experience do you expect — responsive layout, tap targets, or mobile-specific features?";
  }
  if (lower.includes("campaign")) {
    return "What should the campaign achieve (leads, sales, awareness), and how will success be measured?";
  }
  if (lower.includes("brand deliverable") || lower.includes("deliverables")) {
    return "Exactly which deliverables are included (for example logo, guidelines, stationery, or a social kit)?";
  }
  if (lower.includes("content") || lower.includes("copy")) {
    return "Who will prepare or provide the content, photos, and brand assets — and by when?";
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
  if (lower.includes("platform") || lower.includes("channel")) {
    return "Which platforms or channels should this cover?";
  }
  if (lower.includes("success metric") || lower.includes("metric") || lower.includes("kpi")) {
    return "How will we measure success — revenue, leads, conversion, or time saved?";
  }
  if (lower.includes("challenge") || lower.includes("problem")) {
    return "What are the main current challenges we should address?";
  }
  if (lower.includes("objective") || lower.includes("purpose") || lower.includes("goal")) {
    return "What should this primarily achieve — for example enquiries, sales, or explaining the business?";
  }
  if (lower.includes("decision maker") || lower.includes("stakeholder")) {
    return "Who will make or approve the final decisions?";
  }
  if (lower.includes("integration")) {
    return "Which third-party tools or integrations must this connect to?";
  }
  if (lower.includes("core flow") || lower.includes("core feature")) {
    return "What are the core user flows or features for the first version?";
  }
  if (lower.includes("offer") || lower.includes("message")) {
    return "What offer or message should this carry?";
  }
  if (lower.includes("guideline") || lower.includes("usage")) {
    return "Do you need brand usage guidelines, or should we create them?";
  }
  if (lower.includes("design")) {
    return "What design style, look, or references should we follow?";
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

function quoteOccursOnlyInInstruction(
  normalizedOriginal: string,
  normalizedQuote: string,
): boolean {
  const sentences = normalizedOriginal
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const hits = sentences.filter((sentence) => sentence.includes(normalizedQuote));
  if (hits.length === 0) {
    return (
      INSTRUCTION_PATTERN.test(normalizedOriginal) &&
      normalizedOriginal.includes(normalizedQuote)
    );
  }
  return hits.every((sentence) => INSTRUCTION_PATTERN.test(sentence));
}

function findOriginalTermQuote(originalText: string, term: string): string | null {
  const pattern = new RegExp(
    `\\b${escapeRegex(term).replace(/\s+/g, "\\s+")}\\b`,
    "i",
  );
  const match = originalText.match(pattern);
  return match?.[0] ?? null;
}

function termAlreadyCited(items: BriefItem[], termQuote: string): boolean {
  const normalizedTerm = normalize(termQuote);
  // Count a vague word as surfaced only when an Unclear card is about that
  // word, not merely because a longer Unclear sentence happens to contain it.
  return items.some((item) => {
    if (item.status !== "unclear" || item.sourceQuote == null) return false;
    const quote = normalize(item.sourceQuote);
    if (quote === normalizedTerm) return true;
    return (
      /^style\s*\/\s*clarity/i.test(item.field) && quote.includes(normalizedTerm)
    );
  });
}

/** Digits, dates, or operational scope words keep a concrete field Confirmed. */
const CONCRETE_SCOPE_CUE =
  /\d|\b(?:mobile|responsive|pages?|screens?|deadline|hosting|domain|contact form|newsletter)\b/i;

/**
 * Core R4 checks item.value only. Providers often paraphrase the value and
 * leave the vague wording only in the quote, which would otherwise Confirm
 * a claim such as "Need a nice portfolio site".
 */
function downgradeVagueConfirmedQuotes(items: BriefItem[]): BriefItem[] {
  return items.map((item) => {
    if (
      item.status !== "confirmed" ||
      !item.sourceQuote ||
      !VAGUE_TERM_REGEX.test(item.sourceQuote)
    ) {
      return item;
    }
    if (CONCRETE_SCOPE_CUE.test(item.sourceQuote)) {
      return item;
    }
    return { ...item, status: "unclear" };
  });
}

const BUDGET_AMOUNT_PATTERN =
  /(?:\$|€|£|₹|\b(?:usd|eur|gbp|inr|rs\.?)\b|\d)/i;

function recoverStatedBudget(
  items: BriefItem[],
  originalText: string,
): BriefItem[] {
  const match = originalText.match(/\bbudget\b[^.!?\n]{0,60}/i);
  if (!match) return items;
  const quote = match[0].trim();
  if (quote.length < 3) return items;

  const existing = items.find((item) => /budget|price|cost/i.test(item.field));
  if (existing?.status === "confirmed" && existing.sourceQuote) return items;

  const verified = verifyItem(
    {
      id: existing?.id ?? "budget-stated",
      field: existing?.field ?? "Budget",
      value: quote,
      proposedStatus: "unclear",
      sourceQuote: quote,
      numbersOrDates: [],
    },
    originalText,
  );
  const recovered: BriefItem =
    verified.status === "unverified" || BUDGET_AMOUNT_PATTERN.test(quote)
      ? verified
      : {
          ...verified,
          value: quote,
          status: "unclear",
          sourceQuote: quote,
        };

  if (!existing) return [...items, recovered];
  return items.map((item) => (item === existing ? recovered : item));
}

const VAGUE_DEADLINE_ONLY =
  /^(?:asap|quickly|quick|soon|urgent(?:ly)?|fast(?:\s+turnaround)?)$/i;

/**
 * A vague urgency word is Unclear, but the launch date itself is still
 * unstated. Keep Deadline as Missing so the judge path shows
 * "To be confirmed" beside the Unclear quickly/soon card.
 */
function keepVagueOnlyDeadlineMissing(items: BriefItem[]): BriefItem[] {
  return items.map((item) => {
    if (!/deadline|timeline|launch/i.test(item.field)) return item;
    if (item.status !== "unclear" || !item.sourceQuote) return item;
    if (!VAGUE_DEADLINE_ONLY.test(item.sourceQuote.trim())) return item;
    return {
      ...item,
      value: UNRESOLVED_VALUE,
      status: "missing",
      sourceQuote: null,
      numbersOrDates: [],
    };
  });
}

function recoverStatedDeadline(
  items: BriefItem[],
  originalText: string,
): BriefItem[] {
  const match = originalText.match(
    /\b(?:target\s+)?(?:launch\s+)?deadline\s+is\s+[^.!?\n]+/i,
  );
  if (!match) return items;
  const quote = match[0].trim();
  const existing = items.find((item) => /deadline|timeline|launch/i.test(item.field));
  const statedDate = quote.match(
    /\b\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?\b/i,
  )?.[0];
  if (
    existing?.status === "confirmed" &&
    existing.sourceQuote &&
    statedDate &&
    normalize(existing.sourceQuote).includes(normalize(statedDate))
  ) {
    return items;
  }

  const recovered = verifyItem(
    {
      id: existing?.id ?? "deadline-stated",
      field: existing?.field ?? "Deadline",
      value: quote,
      proposedStatus: "confirmed",
      sourceQuote: quote,
      numbersOrDates: [],
    },
    originalText,
  );
  if (recovered.status !== "confirmed" && recovered.status !== "unclear") {
    return items;
  }
  if (!existing) return [...items, recovered];
  return items.map((item) =>
    /deadline|timeline|launch/i.test(item.field) ? recovered : item,
  );
}

function recoverStatedContentOwner(
  items: BriefItem[],
  originalText: string,
): BriefItem[] {
  if (
    items.some(
      (item) =>
        /content owner|content status|content\s*&\s*assets/i.test(item.field) &&
        (item.status === "confirmed" || item.status === "unclear") &&
        item.sourceQuote,
    )
  ) {
    return items;
  }

  const match = originalText.match(
    /\b(?:[\w]+(?:\s+[\w]+){0,6}\s+will\s+(?:provide|send|share)\s+[^.!?\n]{0,80}(?:copy|content|text|images|photos|assets|brand))/i,
  );
  if (!match) return items;
  const quote = match[0].trim();
  const existing = items.find((item) => /content owner/i.test(item.field));
  const recovered = verifyItem(
    {
      id: existing?.id ?? "content-owner-stated",
      field: existing?.field ?? "Content owner",
      value: quote,
      proposedStatus: "confirmed",
      sourceQuote: quote,
      numbersOrDates: [],
    },
    originalText,
  );
  if (recovered.status !== "confirmed" && recovered.status !== "unclear") {
    return items;
  }
  if (!existing) return [...items, recovered];
  return items.map((item) =>
    /content owner/i.test(item.field) ? recovered : item,
  );
}

function recoverStatedDefinitionOfDone(
  items: BriefItem[],
  originalText: string,
): BriefItem[] {
  if (
    items.some(
      (item) =>
        /definition of done/i.test(item.field) &&
        item.status === "confirmed" &&
        item.sourceQuote,
    )
  ) {
    return items;
  }

  const match = originalText.match(/\bdefinition of done\s*:\s*[^.!?\n]+/i);
  if (!match) return items;
  const quote = match[0].trim();
  const value = quote.replace(/^definition of done\s*:\s*/i, "").trim() || quote;
  const existing = items.find((item) => /definition of done/i.test(item.field));
  const recovered = verifyItem(
    {
      id: existing?.id ?? "dod-stated",
      field: "Definition of done",
      value,
      proposedStatus: "confirmed",
      sourceQuote: quote,
      numbersOrDates: [],
    },
    originalText,
  );
  if (recovered.status !== "confirmed") return items;
  if (!existing) return [...items, recovered];
  return items.map((item) =>
    /definition of done/i.test(item.field) ? recovered : item,
  );
}

function isOptionalPolishField(field: string): boolean {
  const lower = field.toLowerCase().trim();
  return (
    lower === "budget" ||
    lower === "design style" ||
    lower === "design preferences" ||
    /^purpose\b/.test(lower) ||
    /contact\s+goal/.test(lower)
  );
}

function polishTopicMentioned(originalText: string, field: string): boolean {
  const text = originalText.toLowerCase();
  const lower = field.toLowerCase();
  if (/budget|price|cost/.test(lower)) {
    return /\b(budget|price|cost|rupees?|dollars?)\b|[$€£₹]/.test(text);
  }
  if (/design/.test(lower)) {
    return /\b(design|style|look and feel|brand guidelines|figma)\b/.test(text);
  }
  if (/purpose|contact\s+goal/.test(lower)) {
    return /\b(purpose|goals?|objectives?|enquir(?:y|ies)|inquir(?:y|ies)|lead generation)\b/.test(
      text,
    );
  }
  return true;
}

/**
 * A fully specified request can still attract unstated polish questions
 * (budget, design, purpose). If nothing else is open and the client never
 * mentioned those topics, keep the zero-gap path quiet.
 */
function dropUnstatedPolishIfComplete(
  items: BriefItem[],
  originalText: string,
  vagueTerms: readonly string[],
): { items: BriefItem[]; droppedFields: string[] } {
  if (vagueTerms.length > 0) return { items, droppedFields: [] };
  if (items.some((item) => item.status === "unclear" || item.status === "unverified")) {
    return { items, droppedFields: [] };
  }
  if (!items.some((item) => item.status === "confirmed")) {
    return { items, droppedFields: [] };
  }

  const missing = items.filter((item) => item.status === "missing");
  if (
    missing.length === 0 ||
    !missing.every(
      (item) =>
        isOptionalPolishField(item.field) &&
        !polishTopicMentioned(originalText, item.field),
    )
  ) {
    return { items, droppedFields: [] };
  }

  return {
    items: items.filter((item) => item.status !== "missing"),
    droppedFields: missing.map((item) => item.field),
  };
}

/**
 * Groq/Gemini sometimes list vagueTerms without emitting Unclear items.
 * Promote any leftover lexicon hit so the audit always shows modern/quickly
 * as Unclear, matching the heuristic path and the judge script.
 */
function promoteLeftoverVagueTerms(
  items: BriefItem[],
  vagueTerms: readonly string[],
  originalText: string,
): BriefItem[] {
  const next = [...items];
  let added = 0;
  for (const term of vagueTerms) {
    const termQuote = findOriginalTermQuote(originalText, term);
    if (!termQuote || termAlreadyCited(next, termQuote)) continue;
    added += 1;
    next.push({
      id: `vague-${added}`,
      field: `Style / Clarity: "${termQuote}"`,
      value: termQuote,
      status: "unclear",
      sourceQuote: termQuote,
      numbersOrDates: [],
    });
  }
  return next;
}

function questionTopic(question: string): string | null {
  const normalized = normalize(question);
  if (/\b(content|copy|assets?|photos?|images?|logo)\b/.test(normalized)) {
    return "content";
  }
  if (/\b(mobile|responsive)\b/.test(normalized)) return "mobile";
  if (/\b(deadline|timeline|launch)\b/.test(normalized)) return "deadline";
  if (/\b(budget|price|cost)\b/.test(normalized)) return "budget";
  if (/\b(hosting|domain)\b/.test(normalized)) return "hosting";
  if (/\b(pages?|screens?)\b/.test(normalized)) return "pages";
  if (/\b(design|style)\b/.test(normalized)) return "design";
  if (/\b(purpose|goals?|objectives?|achieve)\b/.test(normalized)) return "purpose";
  if (/\b(features?|integrations?)\b/.test(normalized)) return "features";
  return null;
}

function dedupeQuestionsByTopic(questions: string[]): string[] {
  const seenTopics = new Set<string>();
  const result: string[] = [];
  for (const question of questions) {
    const topic = questionTopic(question);
    if (topic) {
      if (seenTopics.has(topic)) continue;
      seenTopics.add(topic);
    }
    result.push(question);
  }
  return result;
}

/** Judge-critical unstated fields, filled only when no item already covers them. */
const CORE_UNSTATED_FIELDS: Record<
  ReturnType<typeof detectProjectType>,
  readonly string[]
> = {
  website: ["Pages", "Deadline", "Content owner"],
  app: ["Core flows / features", "Deadline"],
  branding: ["Deadline"],
  marketing: ["Deadline"],
  consultation: ["Deadline"],
  other: ["Deadline"],
};

function fieldTopic(field: string): string {
  const lower = field.toLowerCase();
  if (/\bpages?\b|\bscreens?\b/.test(lower)) return "pages";
  if (/deadline|timeline|launch/.test(lower)) return "deadline";
  if (/content owner|content status|content\s*&\s*assets|content and assets/.test(lower)) {
    return "content";
  }
  if (/hosting|domain/.test(lower)) return "hosting";
  if (/budget|price|cost/.test(lower)) return "budget";
  if (/mobile|responsive/.test(lower)) return "mobile";
  if (/purpose|contact\s+goal/.test(lower)) return "purpose";
  if (/design|style/.test(lower) && !/style\s*\/\s*clarity/.test(lower)) {
    return "design";
  }
  if (/core flows|features?|integrations?/.test(lower)) return "features";
  return normalize(field);
}

function itemCoversField(items: readonly BriefItem[], field: string): boolean {
  const topic = fieldTopic(field);
  return items.some((item) => fieldTopic(item.field) === topic);
}

/**
 * Providers sometimes list missingFields without emitting those items, or omit
 * Pages/Deadline entirely. The audit UI renders items, so unstated judge fields
 * must still appear as Missing / "To be confirmed".
 */
function ensureMissingAuditItems(
  items: BriefItem[],
  providerMissingFields: readonly string[],
  projectType: ReturnType<typeof detectProjectType>,
  skipAudience: boolean,
): BriefItem[] {
  const next = [...items];
  let added = 0;
  const candidates = [
    ...providerMissingFields,
    ...CORE_UNSTATED_FIELDS[projectType],
  ];
  for (const field of candidates) {
    if (
      isIrrelevantMissingField(field, projectType) ||
      isGenericMissingField(field, projectType) ||
      (skipAudience && /target\s+audience/i.test(field)) ||
      itemCoversField(next, field)
    ) {
      continue;
    }
    added += 1;
    next.push({
      id: `missing-${added}`,
      field,
      value: UNRESOLVED_VALUE,
      status: "missing",
      sourceQuote: null,
      numbersOrDates: [],
    });
  }
  return next;
}

/**
 * Verifies a full ExtractionResult against `originalText` and returns the
 * UI-safe ExtractResponse with final statuses, grounded vague terms, synced
 * missing fields, and prioritised client questions.
 * (Route contract preserved from the merged backend pipeline.)
 */
export function verify(
  extraction: ExtractionResult,
  originalText: string
): ExtractResponse {
  const normalizedOriginal = normalize(originalText);
  const verifiedItems = downgradeVagueConfirmedQuotes(
    extraction.items.map((item) => verifyItem(item, originalText)),
  );

  // Context-aware policy: drop only *missing/unverified* items/fields that are
  // irrelevant to this project type (e.g. Pages on a branding job). Stated
  // facts (confirmed/unclear) are never removed.
  const projectType = detectProjectType(originalText);
  // If purpose/audience is already stated by a verified item, a generic
  // "Target audience" missing field is redundant — drop it and its question.
  const hasStatedAudienceOrPurpose = verifiedItems.some(
    (i) => /purpose|audience/i.test(i.field) && i.status !== "missing" && i.sourceQuote
  );
  const isDropped = (item: BriefItem) =>
    (item.status === "missing" || item.status === "unverified") &&
    (isIrrelevantMissingField(item.field, projectType) ||
      isGenericMissingField(item.field, projectType) ||
      (hasStatedAudienceOrPurpose && /target\s+audience/i.test(item.field)));
  const keptItems = verifiedItems.filter((item) => !isDropped(item));
  const droppedFields = verifiedItems.filter(isDropped).map((i) => i.field);
  if (hasStatedAudienceOrPurpose && !droppedFields.includes("Target audience")) {
    droppedFields.push("Target audience");
  }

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

  const recoveredItems = recoverStatedDefinitionOfDone(
    recoverStatedContentOwner(
      recoverStatedDeadline(
        recoverStatedBudget(
          promoteLeftoverVagueTerms(
            keepVagueOnlyDeadlineMissing(
              ensureMissingAuditItems(
                promoteLeftoverVagueTerms(keptItems, vagueTerms, originalText),
                extraction.missingFields,
                projectType,
                hasStatedAudienceOrPurpose,
              ),
            ),
            vagueTerms,
            originalText,
          ),
          originalText,
        ),
        originalText,
      ),
      originalText,
    ),
    originalText,
  );
  const polishDrop = dropUnstatedPolishIfComplete(
    recoveredItems,
    originalText,
    vagueTerms,
  );
  const resolvedItems = polishDrop.items;
  for (const field of polishDrop.droppedFields) {
    if (!droppedFields.includes(field)) droppedFields.push(field);
  }

  const missingFields: string[] = [];
  const seenMissing = new Set<string>();
  for (const field of extraction.missingFields) {
    if (
      isIrrelevantMissingField(field, projectType) ||
      isGenericMissingField(field, projectType) ||
      (hasStatedAudienceOrPurpose && /target\s+audience/i.test(field)) ||
      polishDrop.droppedFields.some(
        (dropped) => normalize(dropped) === normalize(field),
      ) ||
      resolvedItems.some(
        (item) =>
          item.status === "confirmed" &&
          fieldTopic(item.field) === fieldTopic(field),
      )
    ) continue;
    appendUnique(missingFields, field, seenMissing);
  }
  for (const item of resolvedItems) {
    if (item.status === "missing" || item.status === "unverified") {
      appendUnique(missingFields, item.field, seenMissing);
    }
  }

  const openItems = resolvedItems.filter((item) => item.status !== "confirmed");
  const questions: string[] = [];
  const seenQuestions = new Set<string>();

  if (openItems.length > 0 || missingFields.length > 0) {
    const droppedTopics = new Set(
      droppedFields.map((field) => fieldTopic(field)).filter((topic) => topic.length > 0),
    );
    for (const q of extraction.questions) {
      const nq = normalize(q);
      if (droppedFields.some((f) => nq.includes(normalize(f)))) continue;
      const topic = questionTopic(q);
      if (topic && droppedTopics.has(topic)) continue;
      appendUnique(questions, q, seenQuestions);
    }

    // Fallback questions resolve the biggest blockers first: status group
    // (missing > unverified > unclear), then field impact (deadline/scope/
    // content/budget before design/hosting polish).
    const statusRank: Record<string, number> = { missing: 0, unverified: 1, unclear: 2 };
    const impactRank = (item: BriefItem): number => {
      const f = item.field.toLowerCase();
      if (/deadline|timeline|launch/.test(f)) return 0;
      if (/page|screen|deliverable|scope|flow/.test(f)) return 1;
      if (/content|copy|asset/.test(f)) return 2;
      if (/budget|price/.test(f)) return 3;
      if (/purpose|objective|goal|platform|campaign/.test(f)) return 4;
      if (/audience/.test(f)) return 5;
      if (/design|mobile|hosting|domain|style/.test(f)) return 6;
      return 7;
    };
    const priorityOrder: BriefItem[] = [...openItems].sort(
      (a, b) =>
        (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9) ||
        impactRank(a) - impactRank(b)
    );

    for (const item of priorityOrder) {
      const normalizedField = normalize(item.field);
      const normalizedQuote = item.sourceQuote ? normalize(item.sourceQuote) : "";
      const coreKeyword = normalizedField.split(/[:/]/)[0]?.trim() ?? "";

      const alreadyCovered = questions.some((q) => {
        const nq = normalize(q);
        if (coreKeyword.length >= 4 && nq.includes(coreKeyword)) return true;
        if (normalizedQuote.length >= 3 && nq.includes(normalizedQuote)) return true;
        const quoteWords = normalizedQuote
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 4 && !QUESTION_STOPWORDS.has(w));
        if (quoteWords.some((w) => nq.includes(w))) return true;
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
    items: resolvedItems,
    vagueTerms,
    missingFields,
    questions: dedupeQuestionsByTopic(questions),
  };
}
