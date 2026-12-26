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
  type ConflictChoice,
  type DiffKind,
  type ExtractResponse,
  type ExtractionResult,
  type JobStatus,
  type OutOfScopeItem,
  type RawBriefItem,
  type ReplyDiff,
  type ReplyDiffRow,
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

const CONVERSATIONAL_HEDGE_ONLY =
  /^(?:modern|simple|fast|quickly|asap|soon|premium|basic|good|nice|professional|around|about|roughly|approximately|ideally|preferably|maybe|perhaps|possibly|i think|just a small)$/i;

const CONCRETE_PURPOSE_PATTERN =
  /\b(?:sells?|selling|custom\s+orders?|we\s+(?:make|bake|offer|provide)|helps?\s+(?:potential\s+)?customers?|contact us|showcase|purpose|goals?|objectives?)\b/i;

function isConversationalHedgeItem(item: BriefItem): boolean {
  if (/^style\s*\/\s*clarity\b/i.test(item.field)) return true;
  if (/^(budget|deadline|timeline|pages|purpose|feature|deliverable)/i.test(item.field)) {
    return false;
  }
  const value = normalize(item.value);
  const quote = normalize(item.sourceQuote ?? "");
  return CONVERSATIONAL_HEDGE_ONLY.test(value) || CONVERSATIONAL_HEDGE_ONLY.test(quote);
}

/**
 * Conversational hedges stay in `vagueTerms` for source highlighting.
 * They are not audit requirements, so Style / Clarity cards are dropped
 * instead of being promoted into the Unclear list.
 */
function dropConversationalHedgeItems(items: BriefItem[]): BriefItem[] {
  return items.filter((item) => !isConversationalHedgeItem(item));
}

function recoverStatedPurpose(
  items: BriefItem[],
  originalText: string,
): BriefItem[] {
  const match = originalText.match(
    /\b(?:we|i)\s+sell\b[^.!?\n]{0,90}|\bsells?\s+[^.!?\n]{3,70}|\b(?:take|takes|taking)\s+custom\s+orders?\b/i,
  );
  if (!match) return items;
  const quote = match[0].trim();
  if (
    TENTATIVE_PATTERN.test(quote) ||
    VAGUE_TERM_REGEX.test(quote) ||
    APPROX_DEADLINE_PATTERN.test(quote)
  ) {
    return items;
  }

  const existing = items.find((item) => /purpose|contact\s+goal/i.test(item.field));
  const confirmed: BriefItem = {
    id: existing?.id ?? "purpose-1",
    field: existing?.field ?? "Purpose / contact goal",
    value: quote,
    status: "confirmed",
    sourceQuote: quote,
    numbersOrDates: [],
  };
  if (!existing) return [...items, confirmed];
  return items.map((item) =>
    /purpose|contact\s+goal/i.test(item.field) ? confirmed : item,
  );
}

function confirmConcretePurpose(items: BriefItem[]): BriefItem[] {
  return items.map((item) => {
    if (!/purpose|contact\s+goal/i.test(item.field)) return item;
    if (item.status !== "unclear" || !item.sourceQuote) return item;
    const quote = item.sourceQuote;
    if (
      TENTATIVE_PATTERN.test(quote) ||
      VAGUE_TERM_REGEX.test(quote) ||
      APPROX_DEADLINE_PATTERN.test(quote)
    ) {
      return item;
    }
    if (!CONCRETE_PURPOSE_PATTERN.test(quote) && !CONCRETE_PURPOSE_PATTERN.test(item.value)) {
      return item;
    }
    return { ...item, status: "confirmed" };
  });
}

function dropFeatureDumpPages(items: BriefItem[]): BriefItem[] {
  const featureBlob = items
    .filter(
      (item) =>
        /^feature:/i.test(item.field) || /features?\s*\/\s*integrations?/i.test(item.field),
    )
    .map((item) => normalize(`${item.field} ${item.value} ${item.sourceQuote ?? ""}`))
    .join(" ");
  if (!featureBlob) return items;

  return items.filter((item) => {
    if (!/^pages\b/i.test(item.field) || item.status === "missing") return true;
    const text = normalize(`${item.value} ${item.sourceQuote ?? ""}`);
    const namesRealPages =
      /\b\d+\s*(?:pages?|screens?)\b|\b(?:home|about|menu|services|contact)\s+page\b|\bpages?\s*:/i.test(
        text,
      );
    if (namesRealPages) return true;
    const featureWords = ["ordering", "gallery", "contact", "form", "blog", "shop"];
    const onlyFeatures = featureWords.some((word) => text.includes(word));
    return !onlyFeatures;
  });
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
          recoverStatedPurpose(
            confirmConcretePurpose(
              dropFeatureDumpPages(
                dropConversationalHedgeItems(
                  keepVagueOnlyDeadlineMissing(
                    ensureMissingAuditItems(
                      dropConversationalHedgeItems(keptItems),
                      extraction.missingFields,
                      projectType,
                      hasStatedAudienceOrPurpose,
                    ),
                  ),
                ),
              ),
            ),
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

/* -------------------------------------------------------------------------- */
/* Round 3 Phase 1 — Pure Verification, Matching, Conflict & Out-of-Scope     */
/* Helpers (independent of unresolved diffBrief / route integration contracts)*/
/* -------------------------------------------------------------------------- */

export type ItemMatchStrategy = "id" | "normalized_field";

export interface ItemMatchResult {
  item: BriefItem;
  matchedBy: ItemMatchStrategy;
}

/**
 * Matches an incoming item against `existingItems` deterministically:
 * 1. Exact `id` match (when `incoming.id` is non-empty after trim)
 * 2. Normalized `field` fallback (`normalize(existing.field) === normalize(incoming.field)`)
 *
 * `excludedIds` prevents matching the same existing item more than once during
 * batch passes without mutating inputs.
 */
export function matchExistingItem(
  existingItems: readonly BriefItem[],
  incoming: Pick<BriefItem, "id" | "field">,
  excludedIds?: ReadonlySet<string>,
): ItemMatchResult | null {
  const incomingId = incoming.id.trim();
  if (incomingId.length > 0) {
    const byId = existingItems.find(
      (item) => item.id === incoming.id && !excludedIds?.has(item.id),
    );
    if (byId) {
      return { item: byId, matchedBy: "id" };
    }
  }

  const normalizedIncomingField = normalize(incoming.field);
  if (normalizedIncomingField.length === 0) {
    return null;
  }

  const byField = existingItems.find(
    (item) =>
      !excludedIds?.has(item.id) &&
      normalize(item.field) === normalizedIncomingField,
  );
  if (byField) {
    return { item: byField, matchedBy: "normalized_field" };
  }

  return null;
}

/** Returns true when the item was explicitly edited by the user. */
export function isUserEditedItem(
  item: Pick<BriefItem, "editedByUser">,
): boolean {
  return item.editedByUser === true;
}

/**
 * Protects `editedByUser: true` items from accidental modification by always
 * returning a fresh copy of `existing` when `existing.editedByUser === true`.
 */
export function protectUserEditedItem(
  existing: BriefItem,
  candidate: BriefItem,
): BriefItem {
  if (isUserEditedItem(existing)) {
    return {
      ...existing,
      numbersOrDates: [...existing.numbersOrDates],
    };
  }
  return {
    ...candidate,
    numbersOrDates: [...candidate.numbersOrDates],
  };
}

export type ContradictionReason =
  | "numeric_or_date_mismatch"
  | "negation_mismatch"
  | "value_mismatch";

export interface ContradictionResult {
  isConflict: boolean;
  reason: ContradictionReason | null;
  conflictNote: string | null;
}

const NEGATION_OR_EXCLUSION_PATTERN =
  /\b(?:no|not|never|without|remov(?:e|ed|ing)|dropp?(?:ed|ing)?|exclud(?:e|ed|ing)|skipp?(?:ed|ing)?|cancell?(?:ed|ing)?|canceled|instead\s+of|replac(?:e|ed|ing)(?:\s+with)?|no\s+longer)\b|\bout of (?:scope|v1)\b/i;

const ALTERNATIVE_SCOPE_PATTERN = /\b(?:or|versus|vs\.?)\b/i;

const CANONICAL_MONTHS: Record<string, string> = {
  jan: "january",
  january: "january",
  feb: "february",
  february: "february",
  mar: "march",
  march: "march",
  apr: "april",
  april: "april",
  may: "may",
  jun: "june",
  june: "june",
  jul: "july",
  july: "july",
  aug: "august",
  august: "august",
  sep: "september",
  sept: "september",
  september: "september",
  oct: "october",
  october: "october",
  nov: "november",
  november: "november",
  dec: "december",
  december: "december",
};

const COMPARISON_STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "be",
  "will",
  "for",
  "of",
  "to",
  "with",
  "on",
  "in",
  "by",
  "at",
  "and",
  "or",
  "as",
]);

interface ComparisonAtoms {
  numbers: Set<string>;
  months: Set<string>;
  currencies: Set<string>;
  words: Set<string>;
}

function isFourDigitYear(token: string): boolean {
  return /^(?:19|20)\d{2}$/.test(token);
}

function setsDiffer<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  const aHasExtra = [...a].some((entry) => !b.has(entry));
  const bHasExtra = [...b].some((entry) => !a.has(entry));
  return aHasExtra && bHasExtra;
}

function monthsConflict(
  existingMonths: ReadonlySet<string>,
  incomingMonths: ReadonlySet<string>,
): boolean {
  if (existingMonths.size === 0 || incomingMonths.size === 0) return false;
  return (
    [...existingMonths].some((m) => !incomingMonths.has(m)) ||
    [...incomingMonths].some((m) => !existingMonths.has(m))
  );
}

function numbersConflict(
  existing: ComparisonAtoms,
  incoming: ComparisonAtoms,
): boolean {
  if (existing.numbers.size === 0 || incoming.numbers.size === 0) {
    return false;
  }

  const extraInExisting = [...existing.numbers].filter(
    (n) => !incoming.numbers.has(n),
  );
  const extraInIncoming = [...incoming.numbers].filter(
    (n) => !existing.numbers.has(n),
  );
  if (extraInExisting.length === 0 && extraInIncoming.length === 0) {
    return false;
  }

  const bothHaveSameMonths =
    existing.months.size > 0 &&
    incoming.months.size > 0 &&
    !monthsConflict(existing.months, incoming.months);
  const existingHasYear = [...existing.numbers].some(isFourDigitYear);
  const incomingHasYear = [...incoming.numbers].some(isFourDigitYear);

  // Allow pure missing-year clarification (e.g. "30 June" <-> "30 June 2026")
  // when months match and no other numeric tokens differ.
  const onlyBenignYearAdded =
    bothHaveSameMonths &&
    extraInExisting.length === 0 &&
    !existingHasYear &&
    extraInIncoming.every(isFourDigitYear);
  const onlyBenignYearOmitted =
    bothHaveSameMonths &&
    extraInIncoming.length === 0 &&
    !incomingHasYear &&
    extraInExisting.every(isFourDigitYear);

  return !(onlyBenignYearAdded || onlyBenignYearOmitted);
}

function isSubset<T>(subset: ReadonlySet<T>, superset: ReadonlySet<T>): boolean {
  for (const entry of subset) {
    if (!superset.has(entry)) return false;
  }
  return true;
}

function extractComparisonAtoms(item: BriefItem): ComparisonAtoms {
  const normValue = normalize(item.value);
  const numbers = new Set<string>();
  const months = new Set<string>();
  const currencies = new Set<string>();
  const words = new Set<string>();

  for (const match of normValue.match(/[$€£¥₹]/g) ?? []) {
    currencies.add(match);
  }

  const rawTokens = [
    ...extractDefensiveTokens(item.value),
    ...sanitizeDeclaredTokens(item.numbersOrDates),
  ];

  for (const token of rawTokens) {
    const normToken = normalize(token);
    for (const numMatch of normToken.match(
      /(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:am|pm|[kmbt])?/g,
    ) ?? []) {
      let compact = numMatch.replace(/,/g, "");
      if (compact.startsWith(".")) {
        compact = `0${compact}`;
      }
      numbers.add(compact);
    }
    for (const wordMatch of normToken.match(/\b[a-z]+\b/g) ?? []) {
      const canonicalMonth = CANONICAL_MONTHS[wordMatch];
      if (canonicalMonth) {
        months.add(canonicalMonth);
      }
    }
  }

  for (const word of normValue.split(/[^\p{L}\p{N}]+/u)) {
    if (word.length < 2) continue;
    if (/^\d+(?:st|nd|rd|th|am|pm|[kmbt])?$/.test(word)) continue;
    if (CANONICAL_MONTHS[word]) continue;
    if (COMPARISON_STOPWORDS.has(word)) continue;
    const stemmed = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
    words.add(stemmed);
  }

  return { numbers, months, currencies, words };
}

/** Formats a deterministic human-readable conflict note for `ReplyDiffRow`. */
export function buildConflictNote(
  existing: Pick<BriefItem, "value" | "editedByUser">,
  incomingValue: string,
): string {
  if (isUserEditedItem(existing)) {
    return `You set ${existing.value}; client reply says ${incomingValue}`;
  }
  return `Confirmed as ${existing.value}; client reply says ${incomingValue}`;
}

/**
 * Detects whether a verified incoming item contradicts an existing Confirmed or
 * user-edited item. Never treats unresolved (`missing` / `unverified` /
 * `UNRESOLVED_VALUE`) inputs as contradictions.
 */
export function detectItemContradiction(
  existing: BriefItem,
  incoming: BriefItem,
): ContradictionResult {
  const existingCommitted =
    (existing.status === "confirmed" || isUserEditedItem(existing)) &&
    existing.value.trim().length > 0 &&
    existing.value !== UNRESOLVED_VALUE;
  const incomingGrounded =
    (incoming.status === "confirmed" || incoming.status === "unclear") &&
    incoming.value.trim().length > 0 &&
    incoming.value !== UNRESOLVED_VALUE;

  if (!existingCommitted || !incomingGrounded) {
    return { isConflict: false, reason: null, conflictNote: null };
  }

  const normExisting = normalize(existing.value);
  const normIncoming = normalize(incoming.value);

  const existingAtoms = extractComparisonAtoms(existing);
  const incomingAtoms = extractComparisonAtoms(incoming);

  if (
    numbersConflict(existingAtoms, incomingAtoms) ||
    monthsConflict(existingAtoms.months, incomingAtoms.months) ||
    setsDiffer(existingAtoms.currencies, incomingAtoms.currencies)
  ) {
    return {
      isConflict: true,
      reason: "numeric_or_date_mismatch",
      conflictNote: buildConflictNote(existing, incoming.value),
    };
  }

  if (normExisting === normIncoming) {
    return { isConflict: false, reason: null, conflictNote: null };
  }

  if (
    NEGATION_OR_EXCLUSION_PATTERN.test(normExisting) !==
    NEGATION_OR_EXCLUSION_PATTERN.test(normIncoming)
  ) {
    return {
      isConflict: true,
      reason: "negation_mismatch",
      conflictNote: buildConflictNote(existing, incoming.value),
    };
  }

  // Flag when a single agreed option is expanded into an unresolved
  // alternative (e.g. "WordPress" -> "WordPress or Shopify"), while ignoring
  // ordinary grammatical uses of "or" that add no new scope/option tokens.
  const incomingIntroducesAlternative =
    !ALTERNATIVE_SCOPE_PATTERN.test(normExisting) &&
    ALTERNATIVE_SCOPE_PATTERN.test(normIncoming) &&
    [...incomingAtoms.words].some((w) => !existingAtoms.words.has(w));
  if (incomingIntroducesAlternative) {
    return {
      isConflict: true,
      reason: "value_mismatch",
      conflictNote: buildConflictNote(existing, incoming.value),
    };
  }

  if (
    normExisting.includes(normIncoming) ||
    normIncoming.includes(normExisting)
  ) {
    return { isConflict: false, reason: null, conflictNote: null };
  }

  if (
    existingAtoms.words.size > 0 &&
    incomingAtoms.words.size > 0 &&
    !isSubset(existingAtoms.words, incomingAtoms.words) &&
    !isSubset(incomingAtoms.words, existingAtoms.words)
  ) {
    return {
      isConflict: true,
      reason: "value_mismatch",
      conflictNote: buildConflictNote(existing, incoming.value),
    };
  }

  return { isConflict: false, reason: null, conflictNote: null };
}

/**
 * Minimal structural candidate accepted by pure out-of-scope verification
 * without assuming an unreleased upstream extraction schema.
 */
export interface OutOfScopeCandidate {
  id: string;
  value: string;
  sourceQuote: string | null;
  status?: Status;
  editedByUser?: boolean;
}

/**
 * Verifies a single out-of-scope item strictly against `sourceText` by
 * reusing `verifyItems()` (rules R1-R6). Never marks an out-of-scope item
 * Confirmed without a valid verbatim quote in `sourceText`, preserves
 * `editedByUser: true` values even when `status` is omitted, and never
 * auto-promotes a previously `unclear` or `UNRESOLVED_VALUE` item to Confirmed
 * simply on re-verification.
 */
export function verifyOutOfScopeItem(
  candidate: OutOfScopeCandidate,
  sourceText: string,
): OutOfScopeItem {
  if (candidate.editedByUser === true) {
    return {
      id: candidate.id,
      value: candidate.value,
      status: candidate.status ?? "unclear",
      sourceQuote: candidate.sourceQuote,
      editedByUser: true,
    };
  }

  if (
    candidate.value === UNRESOLVED_VALUE ||
    candidate.value.trim().length === 0
  ) {
    return {
      id: candidate.id,
      value: UNRESOLVED_VALUE,
      status: candidate.status === "unverified" ? "unverified" : "missing",
      sourceQuote: null,
    };
  }

  const raw: RawBriefItem = {
    id: candidate.id,
    field: "Out of scope",
    value: candidate.value,
    proposedStatus: "confirmed",
    sourceQuote: candidate.sourceQuote,
    numbersOrDates: [],
  };
  const [verified] = verifyItems([raw], sourceText);

  if (verified.status === "missing" || verified.status === "unverified") {
    const status =
      candidate.sourceQuote == null && candidate.status === "unverified"
        ? "unverified"
        : verified.status;
    return {
      id: verified.id,
      value: UNRESOLVED_VALUE,
      status,
      sourceQuote: null,
    };
  }

  const finalStatus: Status =
    candidate.status === "unclear" && verified.status === "confirmed"
      ? "unclear"
      : verified.status;

  return {
    id: verified.id,
    value: verified.value,
    status: finalStatus,
    sourceQuote: verified.sourceQuote,
    ...(candidate.editedByUser !== undefined
      ? { editedByUser: candidate.editedByUser }
      : {}),
  };
}

/** Pure batch out-of-scope verifier against the supplied `sourceText`. */
export function verifyOutOfScopeItems(
  candidates: readonly OutOfScopeCandidate[],
  sourceText: string,
): OutOfScopeItem[] {
  return candidates.map((candidate) =>
    verifyOutOfScopeItem(candidate, sourceText),
  );
}

/* -------------------------------------------------------------------------- */
/* Round 3 M3a — Deterministic Reply-Diff Engine (`diffBrief`)                */
/* -------------------------------------------------------------------------- */

export interface DiffBriefOptions {
  existingOutOfScope?: readonly OutOfScopeItem[];
  replyOutOfScope?: readonly OutOfScopeCandidate[];
  jobStatus?: JobStatus;
}

function cloneBriefItem(item: BriefItem): BriefItem {
  return {
    ...item,
    numbersOrDates: [...item.numbersOrDates],
  };
}

function buildDiffRow(params: {
  itemId: string;
  field: string;
  kind: DiffKind;
  beforeValue: string;
  afterValue: string;
  beforeStatus: Status;
  afterStatus: Status;
  replyQuote: string | null;
  conflictNote: string | null;
  editedByUser: boolean;
}): ReplyDiffRow {
  return {
    itemId: params.itemId,
    field: params.field,
    kind: params.kind,
    beforeValue: params.beforeValue,
    afterValue: params.afterValue,
    beforeStatus: params.beforeStatus,
    afterStatus: params.afterStatus,
    replyQuote: params.replyQuote,
    conflictNote: params.conflictNote,
    editedByUser: params.editedByUser,
  };
}

function verifyReplyItemsAgainstText(
  replyItems: readonly RawBriefItem[],
  replyText: string,
): BriefItem[] {
  const verifiedList = verifyItems([...replyItems], replyText);
  return verifiedList.map((verified, index) => {
    const raw = replyItems[index];
    if (raw?.sourceQuote == null && raw?.proposedStatus !== "missing") {
      return {
        ...verified,
        status: "unverified",
        value: UNRESOLVED_VALUE,
        sourceQuote: null,
        numbersOrDates: [],
      };
    }
    if (
      verified.status === "confirmed" &&
      raw?.proposedStatus === "unclear"
    ) {
      return {
        ...verified,
        status: "unclear",
        numbersOrDates: [...verified.numbersOrDates],
      };
    }
    return verified;
  });
}

function significantFieldWords(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && w !== "the" && w !== "and" && w !== "for")
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));
}

function fieldsCompatibleForConfirmedIdMatch(
  existingField: string,
  incomingField: string,
): boolean {
  const normA = normalize(existingField);
  const normB = normalize(incomingField);
  if (normA === normB) return true;

  const hasColonA = normA.includes(":");
  const hasColonB = normB.includes(":");
  if (hasColonA && hasColonB) {
    const [prefixA, ...restA] = normA.split(":");
    const [prefixB, ...restB] = normB.split(":");
    if (prefixA.trim() !== prefixB.trim()) {
      return false;
    }
    const wordsA = new Set(significantFieldWords(restA.join(":")));
    const wordsB = significantFieldWords(restB.join(":"));
    return wordsB.some((word) => wordsA.has(word));
  }

  const wordsA = new Set(significantFieldWords(existingField));
  const wordsB = significantFieldWords(incomingField);
  if (wordsB.some((word) => wordsA.has(word))) {
    return true;
  }

  const topicA = fieldTopic(existingField);
  const topicB = fieldTopic(incomingField);
  return (
    topicA === topicB &&
    topicA !== "features" &&
    !hasColonA &&
    !hasColonB
  );
}

function matchItemForDiff(
  existingItems: readonly BriefItem[],
  incoming: Pick<BriefItem, "id" | "field">,
  excludedIds: ReadonlySet<string>,
  jobStatus?: JobStatus,
): ItemMatchResult | null {
  // Independent reply / scope-addition extractions often reuse positional IDs
  // such as "item-1". Match by ID only when the fields are compatible, then
  // fall back to normalized field so an unrelated item is never overwritten.
  // `jobStatus` is kept for callers; the same guard applies on the first reply.
  void jobStatus;
  const incomingId = incoming.id.trim();
  if (incomingId.length > 0) {
    const byId = existingItems.find(
      (item) =>
        item.id === incoming.id &&
        !excludedIds.has(item.id) &&
        fieldsCompatibleForConfirmedIdMatch(item.field, incoming.field),
    );
    if (byId) {
      return { item: byId, matchedBy: "id" };
    }
  }

  const normalizedIncomingField = normalize(incoming.field);
  if (normalizedIncomingField.length === 0) {
    return null;
  }

  const byField = existingItems.find(
    (item) =>
      !excludedIds.has(item.id) &&
      normalize(item.field) === normalizedIncomingField,
  );
  if (byField) {
    return { item: byField, matchedBy: "normalized_field" };
  }

  const incomingTopic = fieldTopic(incoming.field);
  if (
    incomingTopic !== "features" &&
    incomingTopic !== normalizedIncomingField
  ) {
    const byTopic = existingItems.find(
      (item) =>
        !excludedIds.has(item.id) && fieldTopic(item.field) === incomingTopic,
    );
    if (byTopic) {
      return { item: byTopic, matchedBy: "normalized_field" };
    }
  }

  return null;
}

function isDuplicateAddedItem(
  addedItems: readonly BriefItem[],
  incoming: BriefItem,
): boolean {
  const normField = normalize(incoming.field);
  const normValue = normalize(incoming.value);
  return addedItems.some(
    (added) =>
      added.id === incoming.id ||
      (normalize(added.field) === normField &&
        normalize(added.value) === normValue),
  );
}

function allocateUniqueItemId(
  preferredId: string,
  usedIds: Set<string>,
): string {
  const base = preferredId.trim().length > 0 ? preferredId : "item";
  if (!usedIds.has(base)) {
    usedIds.add(base);
    return base;
  }
  let counter = 1;
  while (usedIds.has(`${base}-add-${counter}`)) {
    counter += 1;
  }
  const unique = `${base}-add-${counter}`;
  usedIds.add(unique);
  return unique;
}

function resolveMatchedTransition(
  existing: BriefItem,
  incoming: BriefItem,
  incomingWasProposedMissing: boolean,
): { nextItem: BriefItem; row: ReplyDiffRow | null } {
  const edited = isUserEditedItem(existing);

  // Rule: editedByUser items are never silently overwritten; contradictions are
  // surfaced as conflicts while preserving the user's item intact.
  if (edited) {
    const protectedItem = protectUserEditedItem(existing, existing);
    const contradiction = detectItemContradiction(existing, incoming);
    if (contradiction.isConflict) {
      return {
        nextItem: protectedItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: "conflict",
          beforeValue: existing.value,
          afterValue: incoming.value,
          beforeStatus: existing.status,
          afterStatus: existing.status,
          replyQuote: incoming.sourceQuote,
          conflictNote: contradiction.conflictNote,
          editedByUser: true,
        }),
      };
    }

    if (incoming.status === "confirmed") {
      return {
        nextItem: protectedItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: existing.status === "confirmed" ? "restated" : "still_open",
          beforeValue: existing.value,
          afterValue: existing.value,
          beforeStatus: existing.status,
          afterStatus: existing.status,
          replyQuote: incoming.sourceQuote,
          conflictNote: null,
          editedByUser: true,
        }),
      };
    }

    if (existing.status !== "confirmed" && !incomingWasProposedMissing) {
      return {
        nextItem: protectedItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: "still_open",
          beforeValue: existing.value,
          afterValue: existing.value,
          beforeStatus: existing.status,
          afterStatus: existing.status,
          replyQuote: incoming.sourceQuote,
          conflictNote: null,
          editedByUser: true,
        }),
      };
    }

    return { nextItem: protectedItem, row: null };
  }

  // Missing / Unverified -> Confirmed ("answered") or still_open
  if (existing.status === "missing" || existing.status === "unverified") {
    if (incoming.status === "confirmed") {
      const nextItem: BriefItem = {
        id: existing.id,
        field: existing.field,
        value: incoming.value,
        status: "confirmed",
        sourceQuote: incoming.sourceQuote,
        numbersOrDates: [...incoming.numbersOrDates],
      };
      return {
        nextItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: "answered",
          beforeValue: existing.value,
          afterValue: incoming.value,
          beforeStatus: existing.status,
          afterStatus: "confirmed",
          replyQuote: incoming.sourceQuote,
          conflictNote: null,
          editedByUser: false,
        }),
      };
    }

    if (incoming.status === "unclear") {
      const nextItem: BriefItem = {
        id: existing.id,
        field: existing.field,
        value: incoming.value,
        status: "unclear",
        sourceQuote: incoming.sourceQuote,
        numbersOrDates: [...incoming.numbersOrDates],
      };
      return {
        nextItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: "still_open",
          beforeValue: existing.value,
          afterValue: incoming.value,
          beforeStatus: existing.status,
          afterStatus: "unclear",
          replyQuote: incoming.sourceQuote,
          conflictNote: null,
          editedByUser: false,
        }),
      };
    }

    const nextStatus: Status =
      incoming.status === "unverified" ? "unverified" : existing.status;
    const nextItem: BriefItem = {
      id: existing.id,
      field: existing.field,
      value: UNRESOLVED_VALUE,
      status: nextStatus,
      sourceQuote: null,
      numbersOrDates: [],
    };
    return {
      nextItem,
      row: buildDiffRow({
        itemId: existing.id,
        field: existing.field,
        kind: "still_open",
        beforeValue: existing.value,
        afterValue: UNRESOLVED_VALUE,
        beforeStatus: existing.status,
        afterStatus: nextStatus,
        replyQuote: null,
        conflictNote: null,
        editedByUser: false,
      }),
    };
  }

  // Unclear -> Confirmed ("clarified") or still_open
  if (existing.status === "unclear") {
    if (incoming.status === "confirmed") {
      const nextItem: BriefItem = {
        id: existing.id,
        field: existing.field,
        value: incoming.value,
        status: "confirmed",
        sourceQuote: incoming.sourceQuote,
        numbersOrDates: [...incoming.numbersOrDates],
      };
      return {
        nextItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: "clarified",
          beforeValue: existing.value,
          afterValue: incoming.value,
          beforeStatus: "unclear",
          afterStatus: "confirmed",
          replyQuote: incoming.sourceQuote,
          conflictNote: null,
          editedByUser: false,
        }),
      };
    }

    if (incoming.status === "unclear") {
      const nextItem: BriefItem = {
        id: existing.id,
        field: existing.field,
        value: incoming.value,
        status: "unclear",
        sourceQuote: incoming.sourceQuote,
        numbersOrDates: [...incoming.numbersOrDates],
      };
      return {
        nextItem,
        row: buildDiffRow({
          itemId: existing.id,
          field: existing.field,
          kind: "still_open",
          beforeValue: existing.value,
          afterValue: incoming.value,
          beforeStatus: "unclear",
          afterStatus: "unclear",
          replyQuote: incoming.sourceQuote,
          conflictNote: null,
          editedByUser: false,
        }),
      };
    }

    // Incoming reply failed verification or omitted quote: preserve existing
    // unclear evidence rather than wiping out the original quote.
    const preserved = cloneBriefItem(existing);
    return {
      nextItem: preserved,
      row: buildDiffRow({
        itemId: existing.id,
        field: existing.field,
        kind: "still_open",
        beforeValue: existing.value,
        afterValue: existing.value,
        beforeStatus: "unclear",
        afterStatus: "unclear",
        replyQuote: null,
        conflictNote: null,
        editedByUser: false,
      }),
    };
  }

  // Confirmed -> restated or conflict (contradictory value becomes Unclear + note)
  const contradiction = detectItemContradiction(existing, incoming);
  if (contradiction.isConflict) {
    const nextItem: BriefItem = {
      id: existing.id,
      field: existing.field,
      value: existing.value,
      status: "unclear",
      sourceQuote: existing.sourceQuote,
      numbersOrDates: [...existing.numbersOrDates],
    };
    return {
      nextItem,
      row: buildDiffRow({
        itemId: existing.id,
        field: existing.field,
        kind: "conflict",
        beforeValue: existing.value,
        afterValue: incoming.value,
        beforeStatus: "confirmed",
        afterStatus: "unclear",
        replyQuote: incoming.sourceQuote,
        conflictNote: contradiction.conflictNote,
        editedByUser: false,
      }),
    };
  }

  if (incoming.status === "confirmed") {
    const nextItem: BriefItem = {
      id: existing.id,
      field: existing.field,
      value: existing.value,
      status: "confirmed",
      sourceQuote: incoming.sourceQuote ?? existing.sourceQuote,
      numbersOrDates: [...existing.numbersOrDates],
    };
    return {
      nextItem,
      row: buildDiffRow({
        itemId: existing.id,
        field: existing.field,
        kind: "restated",
        beforeValue: existing.value,
        afterValue: existing.value,
        beforeStatus: "confirmed",
        afterStatus: "confirmed",
        replyQuote: incoming.sourceQuote,
        conflictNote: null,
        editedByUser: false,
      }),
    };
  }

  // Existing Confirmed item not contradicted and not restated with a firm quote
  // (e.g. synthetic missing item or vague non-conflicting mention) remains Confirmed.
  return { nextItem: cloneBriefItem(existing), row: null };
}

function outOfScopeToBriefItem(item: OutOfScopeItem): BriefItem {
  return {
    id: item.id,
    field: "Out of scope",
    value: item.value,
    status: item.status,
    sourceQuote: item.sourceQuote,
    numbersOrDates: extractDefensiveTokens(item.value),
    ...(item.editedByUser !== undefined
      ? { editedByUser: item.editedByUser }
      : {}),
  };
}

function findMatchingOutOfScopeIndex(
  merged: readonly OutOfScopeItem[],
  rawCandidate: OutOfScopeCandidate,
): number {
  const trimmedId = rawCandidate.id.trim();
  if (trimmedId.length > 0) {
    const byId = merged.findIndex((item) => item.id === rawCandidate.id);
    if (byId >= 0) {
      return byId;
    }
  }

  if (
    rawCandidate.value !== UNRESOLVED_VALUE &&
    rawCandidate.value.trim().length > 0
  ) {
    const normalizedValue = normalize(rawCandidate.value);
    const byValue = merged.findIndex(
      (item) =>
        item.value !== UNRESOLVED_VALUE &&
        normalize(item.value) === normalizedValue,
    );
    if (byValue >= 0) {
      return byValue;
    }
  }

  return -1;
}

function mergeOutOfScopeItems(
  existingOutOfScope: readonly OutOfScopeItem[],
  replyOutOfScope: readonly OutOfScopeCandidate[],
  replyText: string,
): { outOfScope: OutOfScopeItem[]; rows: ReplyDiffRow[] } {
  const merged = existingOutOfScope.map((item) => ({ ...item }));
  const rows: ReplyDiffRow[] = [];
  if (replyOutOfScope.length === 0) {
    return { outOfScope: merged, rows };
  }

  const matchedExistingIndices = new Set<number>();

  for (const rawCandidate of replyOutOfScope) {
    const matchIndex = findMatchingOutOfScopeIndex(merged, rawCandidate);

    // Skip duplicates already added or already transitioned in this reply batch.
    if (
      matchIndex >= existingOutOfScope.length ||
      (matchIndex >= 0 && matchedExistingIndices.has(matchIndex))
    ) {
      continue;
    }

    const incoming = verifyOutOfScopeItem(rawCandidate, replyText);

    if (matchIndex >= 0) {
      matchedExistingIndices.add(matchIndex);
      const current = merged[matchIndex];

      if (current.editedByUser === true) {
        const contradiction = detectItemContradiction(
          outOfScopeToBriefItem(current),
          outOfScopeToBriefItem(incoming),
        );
        if (contradiction.isConflict) {
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "conflict",
              beforeValue: current.value,
              afterValue: incoming.value,
              beforeStatus: current.status,
              afterStatus: current.status,
              replyQuote: incoming.sourceQuote,
              conflictNote: contradiction.conflictNote,
              editedByUser: true,
            }),
          );
        } else if (incoming.status === "confirmed") {
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: current.status === "confirmed" ? "restated" : "still_open",
              beforeValue: current.value,
              afterValue: current.value,
              beforeStatus: current.status,
              afterStatus: current.status,
              replyQuote: incoming.sourceQuote,
              conflictNote: null,
              editedByUser: true,
            }),
          );
        }
        continue;
      }

      if (current.status === "missing" || current.status === "unverified") {
        if (incoming.status === "confirmed") {
          merged[matchIndex] = {
            id: current.id,
            value: incoming.value,
            status: "confirmed",
            sourceQuote: incoming.sourceQuote,
          };
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "answered",
              beforeValue: current.value,
              afterValue: incoming.value,
              beforeStatus: current.status,
              afterStatus: "confirmed",
              replyQuote: incoming.sourceQuote,
              conflictNote: null,
              editedByUser: false,
            }),
          );
        } else if (incoming.status === "unclear") {
          merged[matchIndex] = {
            id: current.id,
            value: incoming.value,
            status: "unclear",
            sourceQuote: incoming.sourceQuote,
          };
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "still_open",
              beforeValue: current.value,
              afterValue: incoming.value,
              beforeStatus: current.status,
              afterStatus: "unclear",
              replyQuote: incoming.sourceQuote,
              conflictNote: null,
              editedByUser: false,
            }),
          );
        } else {
          const nextStatus: Status =
            incoming.status === "unverified" ? "unverified" : current.status;
          merged[matchIndex] = {
            id: current.id,
            value: UNRESOLVED_VALUE,
            status: nextStatus,
            sourceQuote: null,
          };
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "still_open",
              beforeValue: current.value,
              afterValue: UNRESOLVED_VALUE,
              beforeStatus: current.status,
              afterStatus: nextStatus,
              replyQuote: null,
              conflictNote: null,
              editedByUser: false,
            }),
          );
        }
        continue;
      }

      if (current.status === "unclear") {
        const sameValueAndQuote =
          normalize(rawCandidate.value) === normalize(current.value) &&
          normalize(rawCandidate.sourceQuote ?? "") ===
            normalize(current.sourceQuote ?? "");

        if (incoming.status === "confirmed" && !sameValueAndQuote) {
          merged[matchIndex] = {
            id: current.id,
            value: incoming.value,
            status: "confirmed",
            sourceQuote: incoming.sourceQuote,
          };
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "clarified",
              beforeValue: current.value,
              afterValue: incoming.value,
              beforeStatus: "unclear",
              afterStatus: "confirmed",
              replyQuote: incoming.sourceQuote,
              conflictNote: null,
              editedByUser: false,
            }),
          );
        } else if (
          incoming.status === "confirmed" ||
          incoming.status === "unclear"
        ) {
          const preservedStatus: Status = "unclear";
          const nextValue =
            sameValueAndQuote || rawCandidate.status === "unclear"
              ? current.value
              : incoming.value;
          const nextQuote =
            sameValueAndQuote || rawCandidate.status === "unclear"
              ? current.sourceQuote
              : incoming.sourceQuote;
          merged[matchIndex] = {
            id: current.id,
            value: nextValue,
            status: preservedStatus,
            sourceQuote: nextQuote,
          };
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "still_open",
              beforeValue: current.value,
              afterValue: nextValue,
              beforeStatus: "unclear",
              afterStatus: preservedStatus,
              replyQuote: nextQuote,
              conflictNote: null,
              editedByUser: false,
            }),
          );
        } else {
          rows.push(
            buildDiffRow({
              itemId: current.id,
              field: "Out of scope",
              kind: "still_open",
              beforeValue: current.value,
              afterValue: current.value,
              beforeStatus: "unclear",
              afterStatus: "unclear",
              replyQuote: null,
              conflictNote: null,
              editedByUser: false,
            }),
          );
        }
        continue;
      }

      // current.status === "confirmed"
      const contradiction = detectItemContradiction(
        outOfScopeToBriefItem(current),
        outOfScopeToBriefItem(incoming),
      );
      if (contradiction.isConflict) {
        merged[matchIndex] = { ...current, status: "unclear" };
        rows.push(
          buildDiffRow({
            itemId: current.id,
            field: "Out of scope",
            kind: "conflict",
            beforeValue: current.value,
            afterValue: incoming.value,
            beforeStatus: "confirmed",
            afterStatus: "unclear",
            replyQuote: incoming.sourceQuote,
            conflictNote: contradiction.conflictNote,
            editedByUser: false,
          }),
        );
      } else if (incoming.status === "confirmed") {
        merged[matchIndex] = {
          ...current,
          status: "confirmed",
          sourceQuote: incoming.sourceQuote ?? current.sourceQuote,
        };
        rows.push(
          buildDiffRow({
            itemId: current.id,
            field: "Out of scope",
            kind: "restated",
            beforeValue: current.value,
            afterValue: current.value,
            beforeStatus: "confirmed",
            afterStatus: "confirmed",
            replyQuote: incoming.sourceQuote,
            conflictNote: null,
            editedByUser: false,
          }),
        );
      }
      continue;
    }

    // Skip empty/UNRESOLVED_VALUE placeholders with no quote.
    if (
      (rawCandidate.value === UNRESOLVED_VALUE ||
        rawCandidate.value.trim().length === 0) &&
      rawCandidate.sourceQuote == null
    ) {
      continue;
    }

    merged.push({ ...incoming });
    const addedKind: DiffKind =
      incoming.status === "confirmed" || incoming.status === "unclear"
        ? "added"
        : "still_open";
    rows.push(
      buildDiffRow({
        itemId: incoming.id,
        field: "Out of scope",
        kind: addedKind,
        beforeValue: UNRESOLVED_VALUE,
        afterValue: incoming.value,
        beforeStatus: "missing",
        afterStatus: incoming.status,
        replyQuote: incoming.sourceQuote,
        conflictNote: null,
        editedByUser: false,
      }),
    );
  }

  return { outOfScope: merged, rows };
}

/**
 * Deterministic reply-diff engine (M3a).
 *
 * Verifies incoming reply items strictly against `replyText` (never against
 * the original brief), matches existing items by `id` then normalized `field`,
 * applies `docs/REPLY_DIFF_DESIGN.md` transitions fail-closed, preserves
 * `editedByUser` items, and guarantees summary counts equal actual row counts.
 */
export function diffBrief(
  existingItems: readonly BriefItem[],
  replyItems: readonly RawBriefItem[],
  replyText: string,
  options?: DiffBriefOptions,
): ReplyDiff {
  const verifiedIncoming = verifyReplyItemsAgainstText(replyItems, replyText);
  const updatedByExistingIndex = new Map<number, BriefItem>();
  const indexById = new Map<string, number>();
  existingItems.forEach((item, index) => {
    indexById.set(item.id, index);
  });

  const matchedExistingIds = new Set<string>();
  const usedItemIds = new Set<string>(existingItems.map((item) => item.id));
  const rows: ReplyDiffRow[] = [];
  const addedItems: BriefItem[] = [];

  for (let i = 0; i < verifiedIncoming.length; i += 1) {
    const incoming = verifiedIncoming[i];
    const raw = replyItems[i];
    const match = matchItemForDiff(
      existingItems,
      incoming,
      matchedExistingIds,
      options?.jobStatus,
    );

    if (match) {
      matchedExistingIds.add(match.item.id);
      const existingIndex = indexById.get(match.item.id);
      const { nextItem, row } = resolveMatchedTransition(
        match.item,
        incoming,
        raw?.proposedStatus === "missing",
      );
      if (existingIndex !== undefined) {
        updatedByExistingIndex.set(existingIndex, nextItem);
      }
      if (row) {
        rows.push(row);
      }
      continue;
    }

    // Isolate synthetic missing fields emitted by reply extraction: an unmatched
    // item with proposedStatus="missing" and null quote is not new client scope.
    if (
      incoming.status === "missing" &&
      raw?.proposedStatus === "missing" &&
      raw.sourceQuote == null
    ) {
      continue;
    }

    if (isDuplicateAddedItem(addedItems, incoming)) {
      continue;
    }

    const clonedAdded = cloneBriefItem(incoming);
    clonedAdded.id = allocateUniqueItemId(clonedAdded.id, usedItemIds);
    addedItems.push(clonedAdded);

    const addedKind: DiffKind =
      clonedAdded.status === "confirmed" || clonedAdded.status === "unclear"
        ? "added"
        : "still_open";

    rows.push(
      buildDiffRow({
        itemId: clonedAdded.id,
        field: clonedAdded.field,
        kind: addedKind,
        beforeValue: UNRESOLVED_VALUE,
        afterValue: clonedAdded.value,
        beforeStatus: "missing",
        afterStatus: clonedAdded.status,
        replyQuote: clonedAdded.sourceQuote,
        conflictNote: null,
        editedByUser: false,
      }),
    );
  }

  const finalItems: BriefItem[] = [];
  for (let i = 0; i < existingItems.length; i += 1) {
    const existing = existingItems[i];
    const updated = updatedByExistingIndex.get(i);
    if (updated) {
      finalItems.push(updated);
      continue;
    }

    // Unaddressed existing items remain unchanged. Confirmed items stay Confirmed
    // (no still_open row); unresolved items stay unresolved and are surfaced as still_open.
    const preserved = cloneBriefItem(existing);
    finalItems.push(preserved);

    if (
      preserved.status === "missing" ||
      preserved.status === "unclear" ||
      preserved.status === "unverified"
    ) {
      rows.push(
        buildDiffRow({
          itemId: preserved.id,
          field: preserved.field,
          kind: "still_open",
          beforeValue: preserved.value,
          afterValue: preserved.value,
          beforeStatus: preserved.status,
          afterStatus: preserved.status,
          replyQuote: null,
          conflictNote: null,
          editedByUser: isUserEditedItem(preserved),
        }),
      );
    }
  }

  finalItems.push(...addedItems);

  const oosMerge = mergeOutOfScopeItems(
    options?.existingOutOfScope ?? [],
    options?.replyOutOfScope ?? [],
    replyText,
  );
  rows.push(...oosMerge.rows);

  return buildReplyDiff(replyText, rows, finalItems, oosMerge.outOfScope);
}

/* -------------------------------------------------------------------------- */
/* Round 3 M3b / M3e — Conflict Resolution & Summary Count Validation         */
/* -------------------------------------------------------------------------- */

/**
 * Pure summary-count helper (M3e).
 * Counts exact transitions in `rows`; `added` and `restated` are excluded
 * from the four `ReplyDiff` summary counters per the frozen contract.
 */
export function summarizeDiffRows(
  rows: readonly ReplyDiffRow[],
): Pick<ReplyDiff, "answered" | "clarified" | "conflicts" | "stillOpen"> {
  let answered = 0;
  let clarified = 0;
  let conflicts = 0;
  let stillOpen = 0;

  for (const row of rows) {
    switch (row.kind) {
      case "answered":
        answered += 1;
        break;
      case "clarified":
        clarified += 1;
        break;
      case "conflict":
        conflicts += 1;
        break;
      case "still_open":
        stillOpen += 1;
        break;
      case "restated":
      case "added":
        break;
    }
  }

  return { answered, clarified, conflicts, stillOpen };
}

function buildReplyDiff(
  replyText: string,
  rows: ReplyDiffRow[],
  items: BriefItem[],
  outOfScope: OutOfScopeItem[],
): ReplyDiff {
  return {
    replyText,
    rows,
    ...summarizeDiffRows(rows),
    items,
    outOfScope,
  };
}

/**
 * Pure conflict resolver (M3b).
 *
 * Resolves a single `kind: "conflict"` row in `diff` according to `choice`
 * (`"keep_current"` or `"accept_reply"`), re-verifying any accepted reply claim
 * strictly against `diff.replyText` (R1-R6) and never silently overwriting
 * `editedByUser` items with unverified claims. Returns a fresh `ReplyDiff`.
 */
export function applyConflictChoice(
  diff: ReplyDiff,
  itemId: string,
  choice: ConflictChoice,
): ReplyDiff {
  const clonedRows = diff.rows.map((row) => ({ ...row }));
  const clonedItems = diff.items.map(cloneBriefItem);
  const clonedOutOfScope = diff.outOfScope.map((entry) => ({ ...entry }));

  const rowIndex = clonedRows.findIndex(
    (row) => row.itemId === itemId && row.kind === "conflict",
  );
  if (rowIndex < 0) {
    return buildReplyDiff(
      diff.replyText,
      clonedRows,
      clonedItems,
      clonedOutOfScope,
    );
  }

  const targetRow = clonedRows[rowIndex];
  const itemIndex = clonedItems.findIndex((item) => item.id === itemId);
  const targetItem = itemIndex >= 0 ? clonedItems[itemIndex] : undefined;
  const oosIndex =
    itemIndex < 0
      ? clonedOutOfScope.findIndex((entry) => entry.id === itemId)
      : -1;
  const targetOos = oosIndex >= 0 ? clonedOutOfScope[oosIndex] : undefined;

  if (choice === "keep_current") {
    const resolvedKind: DiffKind =
      targetRow.beforeStatus === "confirmed" ? "restated" : "still_open";

    clonedRows[rowIndex] = {
      ...targetRow,
      kind: resolvedKind,
      afterValue: targetRow.beforeValue,
      afterStatus: targetRow.beforeStatus,
      replyQuote: null,
      conflictNote: null,
    };

    if (targetItem && itemIndex >= 0) {
      clonedItems[itemIndex] = {
        ...targetItem,
        value: targetRow.beforeValue,
        status: targetRow.beforeStatus,
        numbersOrDates: [...targetItem.numbersOrDates],
        ...(targetRow.editedByUser ? { editedByUser: true } : {}),
      };
    } else if (targetOos && oosIndex >= 0) {
      clonedOutOfScope[oosIndex] = {
        ...targetOos,
        value: targetRow.beforeValue,
        status: targetRow.beforeStatus,
        ...(targetRow.editedByUser ? { editedByUser: true } : {}),
      };
    }

    return buildReplyDiff(
      diff.replyText,
      clonedRows,
      clonedItems,
      clonedOutOfScope,
    );
  }

  // choice === "accept_reply": verify proposed reply value and quote strictly
  // against diff.replyText via R1-R6 so unverified/hallucinated claims can never pass.
  const candidateRaw: RawBriefItem = {
    id: targetRow.itemId,
    field: targetRow.field,
    value: targetRow.afterValue,
    proposedStatus: "confirmed",
    sourceQuote: targetRow.replyQuote,
    numbersOrDates: extractDefensiveTokens(targetRow.afterValue),
  };
  const [verifiedReply] = verifyItems([candidateRaw], diff.replyText);

  if (
    verifiedReply.status === "missing" ||
    verifiedReply.status === "unverified"
  ) {
    // Reject hallucinated/unverified reply claims. If the existing item is
    // editedByUser, leave the user's item and conflict intact rather than
    // overwriting user edits with UNRESOLVED_VALUE.
    if (targetRow.editedByUser) {
      return buildReplyDiff(
        diff.replyText,
        clonedRows,
        clonedItems,
        clonedOutOfScope,
      );
    }

    clonedRows[rowIndex] = {
      ...targetRow,
      kind: "still_open",
      afterValue: UNRESOLVED_VALUE,
      afterStatus: verifiedReply.status,
      replyQuote: null,
      conflictNote: null,
    };

    if (targetItem && itemIndex >= 0) {
      clonedItems[itemIndex] = {
        id: targetItem.id,
        field: targetItem.field,
        value: UNRESOLVED_VALUE,
        status: verifiedReply.status,
        sourceQuote: null,
        numbersOrDates: [],
      };
    } else if (targetOos && oosIndex >= 0) {
      clonedOutOfScope[oosIndex] = {
        id: targetOos.id,
        value: UNRESOLVED_VALUE,
        status: verifiedReply.status,
        sourceQuote: null,
      };
    }

    return buildReplyDiff(
      diff.replyText,
      clonedRows,
      clonedItems,
      clonedOutOfScope,
    );
  }

  const nextKind: DiffKind =
    verifiedReply.status === "unclear"
      ? "still_open"
      : targetRow.beforeStatus === "unclear"
        ? "clarified"
        : targetRow.beforeStatus === "missing" ||
            targetRow.beforeStatus === "unverified"
          ? "answered"
          : "restated";

  clonedRows[rowIndex] = {
    ...targetRow,
    kind: nextKind,
    afterValue: verifiedReply.value,
    afterStatus: verifiedReply.status,
    replyQuote: verifiedReply.sourceQuote,
    conflictNote: null,
    editedByUser: false,
  };

  if (targetItem && itemIndex >= 0) {
    clonedItems[itemIndex] = {
      id: targetItem.id,
      field: targetItem.field,
      value: verifiedReply.value,
      status: verifiedReply.status,
      sourceQuote: verifiedReply.sourceQuote,
      numbersOrDates: [...verifiedReply.numbersOrDates],
      ...(targetItem.editedByUser !== undefined
        ? { editedByUser: false }
        : {}),
    };
  } else if (targetOos && oosIndex >= 0) {
    clonedOutOfScope[oosIndex] = {
      id: targetOos.id,
      value: verifiedReply.value,
      status: verifiedReply.status,
      sourceQuote: verifiedReply.sourceQuote,
      ...(targetOos.editedByUser !== undefined ? { editedByUser: false } : {}),
    };
  }

  return buildReplyDiff(
    diff.replyText,
    clonedRows,
    clonedItems,
    clonedOutOfScope,
  );
}
