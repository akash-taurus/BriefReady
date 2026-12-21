/**
 * BriefReady — Deterministic highlight span locator (K2a / SH1c)
 * Owner: Keshav Bhandari (Frontend Lead)
 *
 * Uses Mayank's exact `normalize()` from lib/normalize.ts so any quote that
 * passed server verification is guaranteed to locate inside `originalText`,
 * even with curly quotes, BOM/zero-width chars, casing, or extra whitespace.
 *
 * Overlap rules (03-highlight-interaction.md):
 * 1. Confirmed quote wins over vague mark on the same span.
 * 2. If a quote appears multiple times, highlight ALL occurrences and let the
 *    caller activate the first occurrence deterministically.
 * 3. Vague lexicon marks use Mayank's locked VAGUE_LEXICON (word-boundary).
 */

import { normalize } from "./normalize";
import type { BriefItem } from "./types";

/**
 * Locked Vague Lexicon v1 mirrored from lib/verification.ts so client code
 * never pulls server verification logic into the browser bundle.
 */
export const CLIENT_VAGUE_LEXICON = [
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

export interface HighlightSpan {
  start: number;
  end: number;
  kind: "confirmed" | "vague";
  itemId: string | null;
  occurrence: number;
  totalOccurrences: number;
  label: string;
}

export type TextSegment =
  | { type: "text"; text: string; start: number; end: number }
  | { type: "mark"; text: string; span: HighlightSpan };

interface NormalizedIndexMap {
  normalized: string;
  /** Raw inclusive start index for each char in `normalized`. */
  rawStarts: number[];
  /** Raw exclusive end index for each char in `normalized`. */
  rawEnds: number[];
}

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/;
const WS_RE = /\s/;

/**
 * Builds the exact same normalized string as `normalize(raw)` while preserving
 * raw UTF-16 start/end offsets for every normalized character.
 */
function buildNormalizedIndexMap(raw: string): NormalizedIndexMap {
  const chars: string[] = [];
  const rawStarts: number[] = [];
  const rawEnds: number[] = [];

  let i = 0;
  let pendingSpaceStart = -1;
  let pendingSpaceEnd = -1;

  while (i < raw.length) {
    const ch = raw[i];
    if (ZERO_WIDTH_RE.test(ch)) {
      i += 1;
      continue;
    }

    if (WS_RE.test(ch)) {
      if (chars.length > 0) {
        if (pendingSpaceStart === -1) {
          pendingSpaceStart = i;
        }
        pendingSpaceEnd = i + 1;
      }
      i += 1;
      continue;
    }

    if (pendingSpaceStart !== -1) {
      chars.push(" ");
      rawStarts.push(pendingSpaceStart);
      rawEnds.push(pendingSpaceEnd);
      pendingSpaceStart = -1;
      pendingSpaceEnd = -1;
    }

    let mapped = ch.toLowerCase();
    if (ch === "\u2018" || ch === "\u2019") {
      mapped = "'";
    } else if (ch === "\u201C" || ch === "\u201D") {
      mapped = '"';
    }

    // Some Unicode characters expand on toLowerCase (e.g. İ -> i + combining dot).
    for (let k = 0; k < mapped.length; k += 1) {
      chars.push(mapped[k]);
      rawStarts.push(i);
      rawEnds.push(i + 1);
    }

    i += 1;
  }

  return {
    normalized: chars.join(""),
    rawStarts,
    rawEnds,
  };
}

/**
 * Finds ALL raw `[start, end)` occurrences of `quote` inside `originalText`
 * using `normalize()` + `indexOf`.
 */
export function findQuoteOccurrences(
  originalText: string,
  quote: string
): Array<{ start: number; end: number }> {
  const nq = normalize(quote);
  if (!nq) return [];

  const map = buildNormalizedIndexMap(originalText);
  if (!map.normalized) return [];

  const matches: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  while (cursor <= map.normalized.length - nq.length) {
    const idx = map.normalized.indexOf(nq, cursor);
    if (idx === -1) break;
    const endIdx = idx + nq.length - 1;
    const rawStart = map.rawStarts[idx];
    const rawEnd = map.rawEnds[endIdx];
    if (rawStart !== undefined && rawEnd !== undefined && rawEnd > rawStart) {
      matches.push({ start: rawStart, end: rawEnd });
    }
    cursor = idx + Math.max(1, nq.length);
  }
  return matches;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findVagueOccurrences(
  originalText: string,
  extraTerms: readonly string[]
): Array<{ start: number; end: number; term: string }> {
  const terms = Array.from(
    new Set([...CLIENT_VAGUE_LEXICON, ...extraTerms.filter((t) => t.trim().length > 0)])
  );
  // Match longer phrases first (e.g. "just a small" before shorter words).
  terms.sort((a, b) => b.length - a.length);

  const results: Array<{ start: number; end: number; term: string }> = [];
  for (const term of terms) {
    const pattern = new RegExp(
      `\\b${escapeRegex(term.trim()).replace(/\s+/g, "\\s+")}\\b`,
      "gi"
    );
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(originalText)) !== null) {
      results.push({
        start: match.index,
        end: match.index + match[0].length,
        term: match[0],
      });
    }
  }
  return results;
}

/**
 * Returns a map of itemId -> occurrence count for confirmed/unclear quotes
 * that were successfully located in `originalText`.
 */
export function buildHighlightSegments(
  originalText: string,
  items: BriefItem[],
  vagueTerms: readonly string[] = []
): {
  segments: TextSegment[];
  quoteMatchCounts: Record<string, number>;
} {
  const quoteMatchCounts: Record<string, number> = {};
  const candidates: Array<HighlightSpan & { priority: number }> = [];

  // 1. Confirmed item quotes (highest priority — beats vague marks on overlap).
  for (const item of items) {
    if (item.status !== "confirmed" || !item.sourceQuote) continue;
    const occs = findQuoteOccurrences(originalText, item.sourceQuote);
    quoteMatchCounts[item.id] = occs.length;
    occs.forEach((occ, idx) => {
      candidates.push({
        start: occ.start,
        end: occ.end,
        kind: "confirmed",
        itemId: item.id,
        occurrence: idx + 1,
        totalOccurrences: occs.length,
        label: `${item.field}: ${item.value} (Confirmed)`,
        priority: 3,
      });
    });
  }

  // 2. Unclear item quotes (priority 2 — linked to a specific card).
  for (const item of items) {
    if (item.status !== "unclear" || !item.sourceQuote) continue;
    const occs = findQuoteOccurrences(originalText, item.sourceQuote);
    quoteMatchCounts[item.id] = occs.length;
    occs.forEach((occ, idx) => {
      candidates.push({
        start: occ.start,
        end: occ.end,
        kind: "vague",
        itemId: item.id,
        occurrence: idx + 1,
        totalOccurrences: occs.length,
        label: `${item.field}: ${item.value} (Unclear)`,
        priority: 2,
      });
    });
  }

  // 3. Lexicon vague terms not covered by an existing confirmed or unclear mark.
  const vagueOccs = findVagueOccurrences(originalText, vagueTerms);
  for (const occ of vagueOccs) {
    candidates.push({
      start: occ.start,
      end: occ.end,
      kind: "vague",
      itemId: null,
      occurrence: 1,
      totalOccurrences: 1,
      label: `Vague wording: “${occ.term}”`,
      priority: 1,
    });
  }

  // Sort by priority desc, then earlier start asc, then longer span desc.
  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (a.start !== b.start) return a.start - b.start;
    return b.end - a.end - (a.end - a.start);
  });

  // Resolve overlaps greedily — Confirmed always wins over vague marks.
  const chosen: HighlightSpan[] = [];
  for (const cand of candidates) {
    const overlaps = chosen.some(
      (existing) => cand.start < existing.end && cand.end > existing.start
    );
    if (!overlaps) {
      chosen.push({
        start: cand.start,
        end: cand.end,
        kind: cand.kind,
        itemId: cand.itemId,
        occurrence: cand.occurrence,
        totalOccurrences: cand.totalOccurrences,
        label: cand.label,
      });
    }
  }

  chosen.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const span of chosen) {
    if (span.start > cursor) {
      segments.push({
        type: "text",
        text: originalText.slice(cursor, span.start),
        start: cursor,
        end: span.start,
      });
    }
    segments.push({
      type: "mark",
      text: originalText.slice(span.start, span.end),
      span,
    });
    cursor = span.end;
  }

  if (cursor < originalText.length) {
    segments.push({
      type: "text",
      text: originalText.slice(cursor),
      start: cursor,
      end: originalText.length,
    });
  }

  return { segments, quoteMatchCounts };
}
