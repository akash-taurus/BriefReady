/**
 * BriefReady — Context-aware project-type detection (shared).
 *
 * One pure detector used by the prompt taxonomy (documented there), the
 * offline heuristic extractor, and the verification wrapper's missing-field
 * policy. Classification is by the DELIVERABLE the client asks for, weighted
 * towards need/build/want phrases — an asset mentioned in passing (e.g.
 * "I already have a logo" on a website project) must not reclassify the job.
 */

export type ProjectType =
  | "website"
  | "app"
  | "branding"
  | "marketing"
  | "consultation"
  | "other";

const SCORED_PATTERNS: Array<{ type: ProjectType; pattern: RegExp; weight: number }> = [
  // App — explicit deliverable language dominates
  { type: "app", pattern: /\b(?:mobile|web|ios|android)\s+app(?:lication)?\b/gi, weight: 4 },
  { type: "app", pattern: /\bbuild\s+(?:an?\s+)?app\b/gi, weight: 4 },
  { type: "app", pattern: /\bapp\b/gi, weight: 1 },
  // Branding — brand work as the deliverable, not a passing asset mention
  { type: "branding", pattern: /\b(?:branding|brand\s+identity|rebrand|logo\s+design|brand\s+guidelines)\b/gi, weight: 4 },
  { type: "branding", pattern: /\bbrand\b/gi, weight: 1 },
  // Marketing — campaigns, ads, lead generation as the ask
  { type: "marketing", pattern: /\b(?:marketing\s+campaign|campaign|advertising|ad\s+campaign|social\s+media\s+marketing|lead\s+generation)\b/gi, weight: 3 },
  { type: "marketing", pattern: /\bmarketing\b/gi, weight: 1 },
  // Consultation — advice/improvement of the business itself
  { type: "consultation", pattern: /\b(?:consultation|consulting|consultant|business\s+advice|business\s+strategy)\b/gi, weight: 4 },
  { type: "consultation", pattern: /\bimprove\s+(?:our|my|the)\s+(?:sales|revenue|business|operations|processes)\b/gi, weight: 3 },
  { type: "consultation", pattern: /\bcurrent\s+challenges\b/gi, weight: 2 },
  // Website — sites/pages/stores as the deliverable
  { type: "website", pattern: /\b(?:website|web\s+site|webpage|landing\s+page|portfolio\s+site)\b/gi, weight: 3 },
  { type: "website", pattern: /\b(?:e-?commerce|online\s+store)\b/gi, weight: 3 },
  { type: "website", pattern: /\bbuild\s+(?:a\s+|an\s+|me\s+a\s+|us\s+a\s+)?(?:modern\s+|simple\s+|new\s+)?(?:website|site|page)\b/gi, weight: 3 },
];

const TIE_BREAK_ORDER: ProjectType[] = ["app", "branding", "marketing", "consultation", "website"];

export function detectProjectType(text: string): ProjectType {
  const scores: Record<ProjectType, number> = {
    website: 0,
    app: 0,
    branding: 0,
    marketing: 0,
    consultation: 0,
    other: 0,
  };
  for (const { type, pattern, weight } of SCORED_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) scores[type] += matches.length * weight;
  }
  let best: ProjectType = "other";
  let bestScore = 0;
  for (const type of TIE_BREAK_ORDER) {
    if (scores[type] > bestScore) {
      best = type;
      bestScore = scores[type];
    }
  }
  return best;
}

/**
 * Missing-field keywords that are irrelevant for a project type. Only the
 * verification wrapper uses this, and only to drop *missing/unverified*
 * items/fields/questions — stated facts are never removed.
 */
const IRRELEVANT_MISSING_KEYWORDS: Record<ProjectType, string[]> = {
  website: [],
  app: ["page"],
  branding: ["page", "screen", "hosting", "domain", "content owner"],
  marketing: ["page", "screen", "hosting", "domain", "definition of done"],
  consultation: ["page", "screen", "hosting", "domain", "content owner", "definition of done", "target audience"],
  other: [],
};

export function isIrrelevantMissingField(field: string, type: ProjectType): boolean {
  const lower = field.toLowerCase();
  return IRRELEVANT_MISSING_KEYWORDS[type].some((keyword) => lower.includes(keyword));
}

/**
 * Strong tentative markers: the client is considering an option, not
 * committing to it. Quote verification alone must never mark these Confirmed.
 * (Bare modals like may/can/could are intentionally excluded — too common in
 * legitimate committed requirements.)
 */
export const TENTATIVE_PATTERN =
  /\b(?:consider\w*|might|maybe|possibly|thinking\s+about|explor\w+|optionally|optional|tentativ\w*)\b/i;

/** Approximate-deadline qualifiers: a deadline carrying one is a target window, not a firm date. */
export const APPROX_DEADLINE_PATTERN =
  /\b(?:around|about|roughly|approximately|preferably|ideally)\b/i;

/**
 * Generic missing-field allowlist per type (verifier wrapper policy):
 * a provider-suggested missing field with no keyword here is a generic
 * template field for this project type and is dropped from missingFields.
 * `other` allows everything (no taxonomy to enforce).
 */
const GENERIC_ALLOW_KEYWORDS: Record<ProjectType, string[]> = {
  website: ["page", "screen", "content", "asset", "copy", "hosting", "domain", "design", "mobile", "purpose", "goal", "budget", "deadline", "timeline", "feature", "integration", "seo", "audience", "definition", "style", "color", "brand"],
  app: ["flow", "feature", "platform", "integration", "deadline", "budget", "design", "mvp", "scope", "user", "role", "definition", "style", "color"],
  branding: ["brand", "deliverable", "design", "audience", "deadline", "budget", "guideline", "usage", "logo", "revision", "approval", "color", "style", "tone"],
  marketing: ["audience", "platform", "channel", "campaign", "objective", "offer", "message", "budget", "deadline", "timeline", "content", "asset", "metric", "kpi", "goal"],
  consultation: ["objective", "challenge", "problem", "metric", "success", "kpi", "decision", "stakeholder", "deadline", "budget", "scope", "goal"],
  other: [],
};

export function isGenericMissingField(field: string, type: ProjectType): boolean {
  if (type === "other") return false;
  const lower = field.toLowerCase();
  return !GENERIC_ALLOW_KEYWORDS[type].some((keyword) => lower.includes(keyword));
}
