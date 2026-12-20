/**
 * BriefReady — Shared text normalisation utility
 * Owner: Mayank Kumar Chauhan (Verification & Core Logic)
 *
 * NOTE: Temporary spec-exact drop-in implementation from
 * roles/05-Mayank-Kumar-Chauhan-Verification-and-Core-Logic.md so the
 * backend pipeline builds and verifies end-to-end. Safe for Mayank to
 * replace/review without changing consumers.
 */

/**
 * Normalises text deterministically before substring quote verification
 * and frontend highlight locating (single source of truth):
 *   lowercase -> curly quotes to straight -> collapse whitespace -> trim
 */
export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
