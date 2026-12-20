/**
 * BriefReady — Offline deterministic heuristic last-resort extractor (S2c)
 * Co-owned by: Sudhanshu Sharma & Mayank Kumar Chauhan
 *
 * Pure TypeScript, zero network calls, zero secrets. Emits the exact same
 * ExtractionResult shape as Groq and Gemini, and passes through Mayank's
 * verify() engine unchanged. Every non-null sourceQuote is sliced verbatim
 * from `originalText` — never fabricated.
 */

import {
  UNRESOLVED_VALUE,
  type ExtractionResult,
  type RawBriefItem,
} from "./types";
import { findVagueTerms } from "./verification";

interface MatchRule {
  field: string;
  pattern: RegExp;
  labelPrefix?: string;
}

const DELIVERABLE_RULES: MatchRule[] = [
  { field: "Deliverable: Landing page", pattern: /\blanding\s+page\b/i },
  { field: "Deliverable: Web app", pattern: /\bweb\s+app(?:lication)?\b/i },
  { field: "Deliverable: Mobile app", pattern: /\bmobile\s+app(?:lication)?\b/i },
  { field: "Deliverable: E-commerce store", pattern: /\b(?:e-?commerce|online\s+store|shop)\b/i },
  { field: "Deliverable: Website", pattern: /\b(?:website|web\s+site|site)\b/i },
  { field: "Deliverable: Dashboard", pattern: /\bdashboard\b/i },
  { field: "Deliverable: Portfolio", pattern: /\bportfolio\b/i },
  { field: "Deliverable: Blog", pattern: /\bblog\b/i },
  { field: "Deliverable: Redesign", pattern: /\bredesign\b/i },
  { field: "Deliverable: Logo / Branding", pattern: /\b(?:logo|brand(?:ing)?\s+kit)\b/i },
  { field: "Deliverable: API / Backend", pattern: /\b(?:api|backend)\b/i },
  { field: "Deliverable: MVP / Prototype", pattern: /\b(?:mvp|prototype)\b/i },
  { field: "Deliverable: App", pattern: /\bapp\b/i },
];

const FEATURE_RULES: MatchRule[] = [
  { field: "Feature: Contact form", pattern: /\bcontact\s+form\b/i },
  { field: "Feature: Auth / Login", pattern: /\b(?:login|log\s+in|sign\s*up|auth(?:entication)?)\b/i },
  { field: "Feature: Payments", pattern: /\b(?:payments?|checkout|stripe|razorpay)\b/i },
  { field: "Feature: Booking", pattern: /\b(?:booking|appointments?|calendar)\b/i },
  { field: "Feature: CMS", pattern: /\b(?:cms|content\s+management)\b/i },
  { field: "Feature: Admin panel", pattern: /\badmin\s+(?:panel|dashboard)\b/i },
  { field: "Feature: Search", pattern: /\bsearch(?:\s+bar|\s+feature)?\b/i },
  { field: "Feature: Analytics", pattern: /\banalytics\b/i },
  { field: "Feature: SEO", pattern: /\bseo\b/i },
  { field: "Feature: Dark mode", pattern: /\bdark\s+mode\b/i },
  { field: "Feature: Chat", pattern: /\b(?:live\s+chat|chat(?:bot)?)\b/i },
  { field: "Feature: Newsletter", pattern: /\bnewsletter\b/i },
  { field: "Feature: Responsive / Mobile", pattern: /\b(?:responsive|mobile[- ]friendly)\b/i },
];

const PAGES_PATTERN =
  /\b(?:\d+(?:[.,]\d+)?\s*(?:-|\s)?(?:pages?|screens?|sections?)|single[- ]page|one[- ]page|multi[- ]page)\b/i;

const CONCRETE_DEADLINE_PATTERN =
  /\b(?:by\s+(?:\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{4}-\d{2}-\d{2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:the\s+)?(?:week|month)|tomorrow)|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+\d+\s+(?:days?|weeks?|months?)|next\s+(?:week|month))\b/i;

const VAGUE_DEADLINE_PATTERN =
  /\b(?:asap|quickly|quick(?:ly)?|soon|urgent(?:ly)?|fast\s+turnaround|fast)\b/i;

const CONTENT_OWNER_PATTERN =
  /\b(?:(?:i(?:'ll| will)|we(?:'ll| will)|client\s+will|you(?:'ll| will)|team\s+will)\s+(?:provide|send|share|write|supply|handle)\s+(?:all\s+|the\s+)?(?:copy|copywriting|content|text|images|photos|assets|logo|branding)(?:\s*(?:,|and)\s*(?:copy|copywriting|content|text|images|photos|assets|logo|branding))*|(?:copy|content|text|images|photos|assets)\s+(?:provided|ready|supplied|included))\b/i;

const BUDGET_PATTERN =
  /(?:(?:\$|€|£|₹|USD|EUR|GBP|INR|Rs\.?)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|lakh|lakhs))?|\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|dollars?|rupees?)\b)/i;

const AUDIENCE_PATTERN =
  /\bfor\s+(?:our\s+|my\s+)?(?:small\s+businesses|local\s+businesses|startups?|students?|customers?|clients?|freelancers?|agencies|clinics?|restaurants?|cafes?|teams?|users?)\b/i;

const TOKEN_EXTRACT_PATTERN =
  /(?:\b\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?\b|\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\d+(?:[.,]\d+)?)/gi;

function extractTokens(text: string): string[] {
  const matches = text.match(TOKEN_EXTRACT_PATTERN);
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

/**
 * Splits `originalText` into sentence/clause spans while returning exact
 * verbatim substrings (never mutated).
 */
function splitClauses(originalText: string): string[] {
  return originalText
    .split(/(?<=[.!?;\n])\s+|\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3);
}

/**
 * Finds the shortest verbatim substring from `originalText` matching `pattern`
 * (or the enclosing clause when a richer quote is clearer).
 */
function findClauseForMatch(clauses: string[], pattern: RegExp): string | null {
  for (const clause of clauses) {
    if (pattern.test(clause)) {
      return clause;
    }
  }
  return null;
}

/**
 * Returns the exact verbatim match of `pattern` in `text`, guaranteed to be
 * a character-for-character substring of `text`.
 */
function exactMatch(text: string, pattern: RegExp): string | null {
  const match = pattern.exec(text);
  return match && match[0].trim().length >= 3 ? match[0].trim() : null;
}

function makeQuestionForField(field: string, status: "missing" | "unclear", quote: string | null): string {
  if (status === "unclear" && quote) {
    return `You wrote "${quote}" — could you clarify what that means concretely for ${field.toLowerCase()}?`;
  }
  switch (field) {
    case "Pages":
      return "How many pages or screens should be included?";
    case "Deadline":
      return "What is your firm deadline or target launch date?";
    case "Content owner":
      return "Who will provide the text, images, and brand assets?";
    case "Target audience":
      return "Who is the target audience for this project?";
    case "Definition of done":
      return "What does 'done' look like for final approval and sign-off?";
    default:
      return `Could you confirm the details for ${field}?`;
  }
}

/**
 * Deterministic offline heuristic extractor.
 * Matches keywords, numeric/date scope clues, and vague terms; leaves every
 * unstated core scoping field explicitly Missing ("To be confirmed").
 */
export function runHeuristic(originalText: string): ExtractionResult {
  const clauses = splitClauses(originalText);
  const items: RawBriefItem[] = [];
  const vagueTerms = findVagueTerms(originalText);
  const missingFields: string[] = [];
  const questions: string[] = [];

  let nextId = 1;
  const pushItem = (
    field: string,
    value: string,
    proposedStatus: RawBriefItem["proposedStatus"],
    sourceQuote: string | null
  ) => {
    const numbersOrDates =
      proposedStatus === "missing" ? [] : extractTokens(value);
    items.push({
      id: `item-${nextId++}`,
      field,
      value,
      proposedStatus,
      sourceQuote,
      numbersOrDates,
    });
  };

  // 1. Deliverables (match specific rules first, avoid duplicate Website + Web app noise)
  let foundDeliverable = false;
  for (const rule of DELIVERABLE_RULES) {
    if (rule.field === "Deliverable: App" && foundDeliverable) continue;
    const match = exactMatch(originalText, rule.pattern);
    if (!match) continue;
    const clause = findClauseForMatch(clauses, rule.pattern) ?? match;
    const clauseVague = findVagueTerms(clause);
    // Keep quote tight around phrase when possible, or clause if short.
    const quote = clause.length <= 140 ? clause : match;
    pushItem(
      rule.field,
      match,
      clauseVague.length > 0 ? "unclear" : "confirmed",
      quote
    );
    foundDeliverable = true;
    break;
  }

  // 2. Pages / Scope size
  const pagesQuote = exactMatch(originalText, PAGES_PATTERN);
  const hasPages = Boolean(pagesQuote);
  if (pagesQuote) {
    pushItem(
      "Pages",
      pagesQuote,
      findVagueTerms(pagesQuote).length > 0 ? "unclear" : "confirmed",
      pagesQuote
    );
  }

  // 3. Features
  for (const rule of FEATURE_RULES) {
    const match = exactMatch(originalText, rule.pattern);
    if (!match) continue;
    pushItem(
      rule.field,
      match,
      findVagueTerms(match).length > 0 ? "unclear" : "confirmed",
      match
    );
  }

  // 4. Deadline / Timeline (concrete date vs vague urgency wording)
  const concreteDeadline = exactMatch(originalText, CONCRETE_DEADLINE_PATTERN);
  const vagueDeadline = exactMatch(originalText, VAGUE_DEADLINE_PATTERN);
  let hasConcreteDeadline = false;
  if (concreteDeadline) {
    pushItem("Deadline", concreteDeadline, "confirmed", concreteDeadline);
    hasConcreteDeadline = true;
  } else if (vagueDeadline) {
    pushItem("Deadline", vagueDeadline, "unclear", vagueDeadline);
  }

  // 5. Content ownership
  const contentQuote = exactMatch(originalText, CONTENT_OWNER_PATTERN);
  const hasContentOwner = Boolean(contentQuote);
  if (contentQuote) {
    pushItem(
      "Content owner",
      contentQuote,
      findVagueTerms(contentQuote).length > 0 ? "unclear" : "confirmed",
      contentQuote
    );
  }

  // 6. Budget (only if stated)
  const budgetQuote = exactMatch(originalText, BUDGET_PATTERN);
  if (budgetQuote) {
    pushItem("Budget", budgetQuote, "confirmed", budgetQuote);
  }

  // 7. Target audience
  const audienceQuote = exactMatch(originalText, AUDIENCE_PATTERN);
  const hasAudience = Boolean(audienceQuote);
  if (audienceQuote) {
    pushItem("Target audience", audienceQuote, "confirmed", audienceQuote);
  }

  // 8. Flag any standalone vague terms not already cited verbatim in an unclear item
  for (const term of vagueTerms) {
    const termQuote = exactMatch(
      originalText,
      new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
    );
    if (!termQuote) continue;
    const alreadyCited = items.some(
      (item) =>
        item.proposedStatus === "unclear" &&
        item.sourceQuote?.toLowerCase().includes(termQuote.toLowerCase())
    );
    if (!alreadyCited) {
      pushItem(`Style / Clarity: "${termQuote}"`, termQuote, "unclear", termQuote);
    }
  }

  // 9. Missing core scoping fields (explicitly "To be confirmed", sourceQuote: null)
  const requiredCoreFields: Array<{ field: string; present: boolean }> = [
    { field: "Pages", present: hasPages },
    { field: "Deadline", present: hasConcreteDeadline },
    { field: "Content owner", present: hasContentOwner },
    { field: "Target audience", present: hasAudience },
    { field: "Definition of done", present: false },
  ];

  for (const core of requiredCoreFields) {
    if (!core.present) {
      // Avoid emitting duplicate Deadline if already flagged as unclear above;
      // still add "Deadline" to missingFields because no firm date exists.
      missingFields.push(core.field);
      const alreadyExists = items.some((i) => i.field === core.field);
      if (!alreadyExists) {
        pushItem(core.field, UNRESOLVED_VALUE, "missing", null);
      }
    }
  }

  // 10. Prioritised questions: missing core blockers first, then unclear phrasing
  const seenQuestions = new Set<string>();
  const addQuestion = (q: string) => {
    const key = q.toLowerCase().trim();
    if (!seenQuestions.has(key)) {
      seenQuestions.add(key);
      questions.push(q);
    }
  };

  for (const field of missingFields) {
    addQuestion(makeQuestionForField(field, "missing", null));
  }
  for (const item of items) {
    if (item.proposedStatus === "unclear") {
      addQuestion(makeQuestionForField(item.field, "unclear", item.sourceQuote));
    }
  }

  return {
    items,
    vagueTerms,
    missingFields,
    questions,
  };
}
