/**
 * BriefReady — Explicit out-of-scope candidate extraction (S3b)
 * Owner: Sudhanshu Sharma (Backend & AI Pipeline)
 *
 * Finds lines the client marked as out of this version. Quotes are sliced
 * verbatim from the source text. Mayank's verifyOutOfScopeItems() decides
 * Confirmed vs downgrade.
 */

import type { OutOfScopeCandidate } from "./verification";

const OUT_OF_SCOPE_PATTERNS: RegExp[] = [
  /\b(?:keep|leave|keeping)\b[^.\n]{0,80}\bout of (?:v1|scope|this version)\b[^.\n]{0,40}/i,
  /\b[^.\n]{3,80}\bout of (?:v1|scope|this version)\b[^.\n]{0,40}/i,
  /\b(?:not in|outside)\s+(?:v1|scope|this version)\b[^.\n]{0,40}/i,
  /\bno\s+[^.\n]{3,60}\s+(?:in v1|for v1|for now)\b/i,
];

function splitClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?\n])\s+|\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 8);
}

function findVerbatimClause(sourceText: string, clause: string): string | null {
  if (sourceText.includes(clause)) return clause;
  const collapsed = clause.replace(/\s+/g, " ");
  const index = sourceText.replace(/\s+/g, " ").indexOf(collapsed);
  if (index === -1) return null;
  return clause;
}

/**
 * Extracts explicit out-of-scope candidates from client text.
 * Each candidate's sourceQuote is a verbatim substring when the clause
 * appears in the original text.
 */
export function extractOutOfScopeCandidates(
  sourceText: string,
): OutOfScopeCandidate[] {
  const seen = new Set<string>();
  const candidates: OutOfScopeCandidate[] = [];

  for (const clause of splitClauses(sourceText)) {
    const matched = OUT_OF_SCOPE_PATTERNS.some((pattern) => pattern.test(clause));
    if (!matched) continue;

    const quote = findVerbatimClause(sourceText, clause) ?? clause;
    const key = quote.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    candidates.push({
      id: `oos-${candidates.length + 1}`,
      value: quote,
      sourceQuote: sourceText.includes(quote) ? quote : null,
    });
  }

  return candidates;
}
