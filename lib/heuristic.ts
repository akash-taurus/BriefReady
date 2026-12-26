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
import {
  APPROX_DEADLINE_PATTERN,
  detectProjectType,
  TENTATIVE_PATTERN,
  type ProjectType,
} from "./projectType";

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
  { field: "Feature: Online ordering", pattern: /\bonline\s+order(?:ing)?\b/i },
  { field: "Feature: Gallery", pattern: /\b(?:photo\s+)?gallery\b/i },
  { field: "Feature: Auth / Login", pattern: /\b(?:login|log\s+in|sign\s*up|auth(?:entication)?)\b/i },
  { field: "Feature: Payments", pattern: /\b(?:payments?|checkout|stripe|razorpay)\b/i },
  { field: "Feature: Paid advertising", pattern: /\bpaid\s+(?:ads?|advertis\w+)\b/i },
  { field: "Feature: Booking", pattern: /\b(?:booking|appointments?|calendar)\b/i },
  { field: "Feature: CMS", pattern: /\b(?:cms|content\s+management)\b/i },
  { field: "Feature: Admin panel", pattern: /\badmin\s+(?:panel|dashboard)\b/i },
  { field: "Feature: Search", pattern: /\bsearch(?:\s+bar|\s+feature)?\b/i },
  { field: "Feature: Analytics", pattern: /\banalytics\b/i },
  { field: "Feature: SEO", pattern: /\bseo\b/i },
  { field: "Feature: Dark mode", pattern: /\bdark\s+mode\b/i },
  { field: "Feature: Chat", pattern: /\b(?:live\s+chat|chat(?:bot)?)\b/i },
  { field: "Feature: Newsletter", pattern: /\bnewsletter\b/i },
  { field: "Feature: Blog", pattern: /\bblog\b/i },
  { field: "Feature: Responsive / Mobile", pattern: /\b(?:responsive|mobile[- ]friendly)\b/i },
];

const PAGES_PATTERN =
  /\b(?:\d+(?:[.,]\d+)?\s*(?:-|\s)?(?:pages?|screens?|sections?)|single[- ]page|one[- ]page|multi[- ]page)\b/i;

const CONCRETE_DEADLINE_PATTERN =
  /\b(?:by\s+(?:\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{4}-\d{2}-\d{2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:the\s+)?(?:week|month)|tomorrow)|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+\d+\s+(?:days?|weeks?|months?)|next\s+(?:week|month))\b/i;

const VAGUE_DEADLINE_PATTERN =
  /\b(?:asap|quickly|quick(?:ly)?|soon|urgent(?:ly)?|fast\s+turnaround|fast)\b/i;

const CONTENT_OWNER_PATTERN =
  /\b(?:(?:i(?:'ll| will)|we(?:'ll| will)|client\s+will|you(?:'ll| will)|team\s+will|[\w]+(?:\s+[\w]+){0,6}\s+will)\s+(?:provide|send|share|write|supply|handle)\s+(?:all\s+|the\s+)?(?:final\s+)?(?:copy|copywriting|content|text|images|photos|assets|logo|branding|brand\s+images)(?:\s*(?:,|and)\s*(?:final\s+)?(?:copy|copywriting|content|text|images|photos|assets|logo|branding|brand\s+images))*|(?:copy|content|text|images|photos|assets)\s+(?:provided|ready|supplied|included))\b/i;

const BUDGET_PATTERN =
  /(?:(?:\$|€|£|₹|USD|EUR|GBP|INR|Rs\.?)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|lakh|lakhs))?|\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|dollars?|rupees?)\b|(?:around|about|roughly|approximately)\s+\d[\d,]*(?:\.\d+)?\s*k\b|\b\d[\d,]*(?:\.\d+)?\s*k\b)/i;

const AUDIENCE_PATTERN =
  /\bfor\s+(?:our\s+|my\s+)?(?:small\s+businesses|local\s+businesses|startups?|students?|customers?|clients?|freelancers?|agencies|clinics?|restaurants?|cafes?|teams?|users?)\b/i;

// Context-aware stated-fact detectors (project-type gated where noted).
const PURPOSE_PATTERN =
  /\b(?:explain\w*|describ\w*|showcas\w*)\b[^.,;\n]{0,70}|\bhelps?\s+(?:potential\s+)?customers?\s+to\s+contact\b[^.,;\n]{0,40}|\b(?:we|i)\s+sell\b[^.,;\n]{0,80}|\bsells?\s+[^.,;\n]{3,60}|\bcustom\s+orders?\b/i;
const ASSETS_PATTERN =
  /\b(?:already\s+have|have|has|ready\s+with)\b[^.,;\n]{0,45}\b(?:logo|photographs?|photos?|images?|brand\s+assets)\b[^.,;\n]{0,30}|\b(?:logo|photographs?)\b[^.,;\n]{0,25}\b(?:already|ready|provided)\b/i;
const CONTENT_STATUS_PATTERN =
  /\b(?:haven't|havent|hasn't|have\s+not)\s+(?:prepared|ready|written)\b[^.,;\n]{0,40}\bcontent\b[^.,;\n]{0,15}|\bcontent\b[^.,;\n]{0,40}\bnot\s+(?:prepared|ready)\b|\bcontent\b[^.,;\n]{0,20}\byet\s+to\s+(?:prepare|write)\b/i;
const MOBILE_PATTERN =
  /\b(?:look\s+good\s+on\s+mobile[^.,;\n]{0,15}|mobile[- ]friendly|responsive|mobile\s+devices?|smartphones?)\b/i;
const HOSTING_PATTERN = /\b(?:hosting|domain|server)\b/i;
const PLATFORMS_PATTERN =
  /\b(?:instagram|facebook|linkedin|tiktok|youtube|google\s+ads|social\s+media|ios|android)\b[^.,;\n]{0,30}/i;
const AUDIENCE_POTENTIAL_PATTERN =
  /\btarget\s+audience\b[^.,;\n]{0,50}|\bpotential\s+customers?\b/i;
const OBJECTIVES_PATTERN =
  /\b(?:generate\s+leads?|increase\s+(?:sales|revenue|traffic|conversions?)|improve\s+(?:sales|revenue|operations|processes)|business\s+objectives?|campaign\s+objectives?)\b[^.,;\n]{0,50}/i;
const CHALLENGES_PATTERN =
  /\b(?:challenges?|struggl\w+|bottleneck\w*|pain\s+points?)\b[^.,;\n]{0,50}/i;
const METRICS_PATTERN =
  /\b(?:success\s+metrics?|kpis?\b|measure\s+success|conversion\s+rate|revenue\s+growth)\b[^.,;\n]{0,40}/i;
const BRAND_DELIVERABLES_PATTERN =
  /\b(?:logo\s+design|brand\s+identity|brand\s+guidelines|stationery|business\s+cards|social\s+media\s+kit)\b[^.,;\n]{0,40}/i;
const OFFER_PATTERN =
  /\b(?:promote|offer|discount|promotion|sale)\b[^.,;\n]{0,50}/i;
const DECISION_MAKER_PATTERN =
  /\b(?:decision\s+maker|stakeholders?|founder|owner\s+will\s+approve)\b[^.,;\n]{0,40}/i;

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
      return "Who will prepare or provide the content, photos, and brand assets — and by when?";
    case "Hosting / domain":
      return "Do you already have hosting and a domain name, or should we set those up?";
    case "Design style":
    case "Design preferences":
      return "What design style, look, or references should we follow?";
    case "Mobile experience":
      return "What mobile experience do you expect — responsive layout, tap targets, or mobile-specific features?";
    case "Purpose / contact goal":
      return "What should this primarily achieve — for example enquiries, sales, or explaining the business?";
    case "Platforms":
    case "Platforms / channels":
      return "Which platforms or channels should this cover?";
    case "Campaign objectives":
      return "What should the campaign achieve (leads, sales, awareness), and how will success be measured?";
    case "Business objectives":
      return "What business outcome should this deliver?";
    case "Current challenges":
      return "What are the main current challenges we should address?";
    case "Success metrics":
      return "How will we measure success — revenue, leads, conversion, or time saved?";
    case "Brand deliverables":
      return "Exactly which deliverables are included (for example logo, guidelines, stationery, or a social kit)?";
    case "Usage / guidelines":
      return "Do you need brand usage guidelines, or should we create them?";
    case "Offer / message":
      return "What offer or message should this carry?";
    case "Decision maker":
      return "Who will make or approve the final decisions?";
    case "Core flows / features":
      return "What are the core user flows or features for the first version?";
    case "Integrations":
      return "Which third-party tools or integrations must this connect to?";
    case "Budget":
      return "What is your expected budget range for this project?";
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
  const projectType: ProjectType = detectProjectType(originalText);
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
    // Tentative deliverables ("considering…", "might build…") are never confirmed.
    const clauseTentative = TENTATIVE_PATTERN.test(clause);
    // Keep quote tight around phrase when possible, or clause if short.
    const quote = clause.length <= 140 ? clause : match;
    pushItem(
      rule.field,
      match,
      clauseVague.length > 0 || clauseTentative ? "unclear" : "confirmed",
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

  // 3. Features (tentative mentions in the enclosing clause stay Unclear)
  for (const rule of FEATURE_RULES) {
    const match = exactMatch(originalText, rule.pattern);
    if (!match) continue;
    const clause = findClauseForMatch(clauses, rule.pattern) ?? match;
    const tentative = TENTATIVE_PATTERN.test(clause);
    pushItem(
      rule.field,
      match,
      findVagueTerms(match).length > 0 || tentative ? "unclear" : "confirmed",
      match
    );
  }

  // 4. Deadline / Timeline (concrete date vs vague urgency wording).
  // Prefer an explicit launch/deadline clause over an earlier content-handoff date.
  const statedDeadlineClause = exactMatch(
    originalText,
    /\b(?:target\s+)?(?:launch\s+)?deadline\s+is\s+[^.!?\n]+/i,
  );
  const concreteDeadline =
    statedDeadlineClause ?? exactMatch(originalText, CONCRETE_DEADLINE_PATTERN);
  const vagueDeadline = exactMatch(originalText, VAGUE_DEADLINE_PATTERN);
  let hasConcreteDeadline = false;
  if (concreteDeadline) {
    const start = originalText.indexOf(concreteDeadline);
    const window =
      start >= 0
        ? originalText.slice(start, start + concreteDeadline.length + 48).split(/[.!?\n]/)[0]
        : concreteDeadline;
    const hedged =
      APPROX_DEADLINE_PATTERN.test(window) || TENTATIVE_PATTERN.test(window);
    pushItem(
      "Deadline",
      hedged ? window : concreteDeadline,
      hedged ? "unclear" : "confirmed",
      hedged ? window : concreteDeadline,
    );
    hasConcreteDeadline = !hedged;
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
    const budgetClause = findClauseForMatch(clauses, BUDGET_PATTERN) ?? budgetQuote;
    const hedged = /\b(?:i think|maybe|ideally|not sure|or so)\b/i.test(budgetClause);
    pushItem(
      "Budget",
      hedged ? budgetClause : budgetQuote,
      hedged ? "unclear" : "confirmed",
      hedged ? budgetClause : budgetQuote,
    );
  }

  // 7. Target audience
  const audienceQuote = exactMatch(originalText, AUDIENCE_PATTERN);
  const hasAudience = Boolean(audienceQuote);
  if (audienceQuote) {
    pushItem("Target audience", audienceQuote, "confirmed", audienceQuote);
  }

  // 7b. Context-aware stated facts: purpose, assets, content status, mobile,
  // hosting, hosting/domain, platforms/objectives/challenges/metrics gated by type.
  const hasField = (field: string) => items.some((i) => i.field === field);
  const pushStatedFact = (
    pattern: RegExp,
    field: string,
    summarize?: (match: string) => string,
    types?: ProjectType[]
  ) => {
    if (types && !types.includes(projectType)) return;
    if (hasField(field)) return;
    const match = exactMatch(originalText, pattern);
    if (!match) return;
    const value = summarize ? summarize(match) : match;
    pushItem(field, value, findVagueTerms(value).length > 0 ? "unclear" : "confirmed", match);
  };
  pushStatedFact(PURPOSE_PATTERN, "Purpose / contact goal");
  pushStatedFact(ASSETS_PATTERN, "Assets available");
  pushStatedFact(CONTENT_STATUS_PATTERN, "Content status", () => "Content not prepared yet", ["website", "app", "marketing"]);
  pushStatedFact(MOBILE_PATTERN, "Mobile experience", () => "Mobile-friendly design", ["website", "app"]);
  pushStatedFact(HOSTING_PATTERN, "Hosting / domain", undefined, ["website", "app"]);
  pushStatedFact(PLATFORMS_PATTERN, "Platforms / channels", undefined, ["marketing"]);
  pushStatedFact(PLATFORMS_PATTERN, "Platforms", undefined, ["app"]);
  pushStatedFact(OBJECTIVES_PATTERN, "Campaign objectives", undefined, ["marketing"]);
  pushStatedFact(OBJECTIVES_PATTERN, "Business objectives", undefined, ["consultation"]);
  pushStatedFact(CHALLENGES_PATTERN, "Current challenges", undefined, ["consultation"]);
  pushStatedFact(METRICS_PATTERN, "Success metrics", undefined, ["marketing", "consultation"]);
  pushStatedFact(BRAND_DELIVERABLES_PATTERN, "Brand deliverables", undefined, ["branding"]);
  pushStatedFact(OFFER_PATTERN, "Offer / message", undefined, ["marketing"]);
  pushStatedFact(DECISION_MAKER_PATTERN, "Decision maker", undefined, ["consultation"]);
  if (!hasAudience) {
    pushStatedFact(AUDIENCE_POTENTIAL_PATTERN, "Target audience", undefined, ["marketing", "branding", "website"]);
  }

  // 8. Conversational hedges stay in vagueTerms for highlighting. They are
  // not separate audit items.

  // 9. Context-aware missing fields: only decisions material to THIS project
  // type, and only when genuinely unstated. (Never a fixed generic template.)
  const hasDesignStyle =
    items.some((i) => /design/i.test(i.field)) ||
    vagueTerms.some((t) => ["modern", "simple", "premium", "basic", "professional"].includes(t.toLowerCase()));
  const hasBudget = Boolean(budgetQuote);
  const hasFeatureItems = items.some((i) => i.field.startsWith("Feature:"));
  const hasIntegrations = items.some(
    (i) => i.field === "Integrations" || /payment|api/i.test(i.field)
  );
  const contextualMissing: Record<ProjectType, Array<{ field: string; present: boolean }>> = {
    website: [
      { field: "Pages", present: hasPages },
      { field: "Deadline", present: hasConcreteDeadline },
      { field: "Content owner", present: hasContentOwner },
      { field: "Hosting / domain", present: hasField("Hosting / domain") },
      { field: "Design style", present: hasDesignStyle },
      { field: "Mobile experience", present: hasField("Mobile experience") },
      { field: "Purpose / contact goal", present: hasField("Purpose / contact goal") },
      { field: "Budget", present: hasBudget },
      { field: "Definition of done", present: false },
    ],
    app: [
      { field: "Core flows / features", present: hasFeatureItems },
      { field: "Platforms", present: hasField("Platforms") },
      { field: "Integrations", present: hasIntegrations },
      { field: "Deadline", present: hasConcreteDeadline },
      { field: "Budget", present: hasBudget },
      { field: "Design preferences", present: hasDesignStyle },
      { field: "Definition of done", present: false },
    ],
    branding: [
      { field: "Brand deliverables", present: hasField("Brand deliverables") },
      { field: "Design preferences", present: hasDesignStyle },
      { field: "Target audience", present: hasAudience || hasField("Target audience") },
      { field: "Usage / guidelines", present: /\b(?:guidelines?|usage|brand\s+book)\b/i.test(originalText) },
      { field: "Deadline", present: hasConcreteDeadline },
      { field: "Budget", present: hasBudget },
    ],
    marketing: [
      { field: "Target audience", present: hasAudience || hasField("Target audience") },
      { field: "Platforms / channels", present: hasField("Platforms / channels") },
      { field: "Campaign objectives", present: hasField("Campaign objectives") },
      { field: "Offer / message", present: hasField("Offer / message") },
      { field: "Content owner", present: hasContentOwner || hasField("Content status") || hasField("Assets available") },
      { field: "Budget", present: hasBudget },
      { field: "Deadline", present: hasConcreteDeadline },
    ],
    consultation: [
      { field: "Business objectives", present: hasField("Business objectives") },
      { field: "Current challenges", present: hasField("Current challenges") },
      { field: "Success metrics", present: hasField("Success metrics") },
      { field: "Decision maker", present: hasField("Decision maker") },
      { field: "Deadline", present: hasConcreteDeadline },
      { field: "Budget", present: hasBudget },
    ],
    other: [
      { field: "Deadline", present: hasConcreteDeadline },
      { field: "Budget", present: hasBudget },
      { field: "Definition of done", present: false },
    ],
  };

  for (const core of contextualMissing[projectType]) {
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
    // Client stated content exists but is not prepared yet -> ask who prepares
    // it and by when, rather than the generic who-provides question.
    const question =
      field === "Content owner" && hasField("Content status")
        ? "Who will prepare the website content, and by when?"
        : field === "Content owner" && hasField("Assets available")
          ? "Who will prepare the remaining content, and by when?"
          : makeQuestionForField(field, "missing", null);
    addQuestion(question);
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
