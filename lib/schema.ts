/**
 * BriefReady — Zod schemas & request bounds (S1b / S1c)
 * Owner: Sudhanshu Sharma (Backend & AI Pipeline)
 *
 * Kept separate from frozen lib/types.ts so client components importing types
 * never pull Zod into browser bundles. Compile-time `satisfies` checks lock
 * these schemas to Akash's frozen v1 contract.
 */

import { z } from "zod";
import type {
  ExtractRequest,
  ExtractionResult,
  ProposedStatus,
  RawBriefItem,
} from "./types";

/** Minimum trimmed length for a valid project request (server law for 400). */
export const MIN_INPUT_CHARS = 10;

/** Maximum allowed request length in characters (server law for 413). */
export const MAX_INPUT_CHARS = 12_000;

/** Early Content-Length guard in bytes before buffering JSON body. */
export const MAX_BODY_BYTES = 64_000;

export const ProposedStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
]) satisfies z.ZodType<ProposedStatus>;

export const RawBriefItemSchema = z.object({
  id: z.string().min(1).max(64),
  field: z.string().min(1).max(160),
  value: z.string().min(1).max(1000),
  proposedStatus: ProposedStatusSchema,
  sourceQuote: z.string().nullable(),
  numbersOrDates: z.array(z.string().max(120)).max(50),
}) satisfies z.ZodType<RawBriefItem>;

export const ExtractionResultSchema = z.object({
  items: z.array(RawBriefItemSchema).max(100),
  vagueTerms: z.array(z.string().max(100)).max(100),
  missingFields: z.array(z.string().max(160)).max(100),
  questions: z.array(z.string().max(500)).max(50),
}) satisfies z.ZodType<ExtractionResult>;

export const ExtractRequestSchema = z.object({
  originalText: z.string(),
}) satisfies z.ZodType<ExtractRequest>;

/**
 * Parses raw LLM text as JSON, tolerating a single outer markdown code fence
 * (e.g. ```json ... ```) while leaving structural trust entirely to Zod.
 */
export function parseJsonCandidate(rawText: string): {
  ok: true;
  data: unknown;
} | {
  ok: false;
  error: string;
} {
  let cleaned = rawText.trim();
  if (!cleaned) {
    return { ok: false, error: "Empty response body" };
  }

  const fenceMatch = cleaned.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  if (fenceMatch && fenceMatch[1] !== undefined) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return { ok: true, data: JSON.parse(cleaned) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid JSON syntax",
    };
  }
}

/**
 * Formats Zod validation issues into a compact path+message summary suitable
 * for server logs and the single bounded repair retry prompt. Never sent to
 * the browser.
 */
export function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 12)
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}
