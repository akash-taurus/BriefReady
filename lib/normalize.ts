/**
 * Normalizes text deterministically for quote verification and UI highlight matching.
 *
 * Single source of truth shared between `lib/verification.ts` and frontend highlighting:
 * strip zero-width/BOM characters -> lowercase -> curly quotes to straight quotes
 * -> collapse whitespace runs -> trim.
 */
export function normalize(s: string): string {
  return s
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
