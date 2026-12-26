/**
 * BriefReady — POST /api/extract route handler (S1c / S2d)
 * Owner: Sudhanshu Sharma (Backend & AI Pipeline)
 *
 * Pipeline order (strictly enforced):
 *   Input guard -> Extract (Groq -> Gemini -> Heuristic) -> Zod gate -> verify() -> JSON
 *
 * Error map (always { error } JSON only, never stack traces or upstream payloads):
 *   400 too-short / invalid JSON body
 *   413 too-long (> 12,000 chars or oversized Content-Length)
 *   502 provider schema validation failure (after 1 bounded retry) or 4xx config error
 *   503 unexpected failure (e.g. heuristic itself errored)
 */

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { PROMPT_VERSION } from "@/lib/prompts";
import {
  ProviderRequestError,
  SchemaValidationError,
  extractWithFallback,
} from "@/lib/providers";
import {
  ExtractRequestSchema,
  MAX_BODY_BYTES,
  MAX_INPUT_CHARS,
  MIN_INPUT_CHARS,
} from "@/lib/schema";
import { extractOutOfScopeCandidates } from "@/lib/outOfScopeExtract";
import type { ExtractErrorResponse, ExtractResponse } from "@/lib/types";
import { verify, verifyOutOfScopeItems } from "@/lib/verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: 400 | 413 | 502 | 503) {
  const body: ExtractErrorResponse = { error: message };
  return NextResponse.json(body, { status });
}

function logExtractEvent(fields: Record<string, string | number | boolean>): void {
  const summary = Object.entries(fields)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(" ");
  console.info(`[extract] ${summary}`);
}

export async function POST(req: Request): Promise<NextResponse> {
  const requestId = randomUUID().slice(0, 8);
  const startedAt = Date.now();

  // Early Content-Length check before reading potentially huge payloads into memory.
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      logExtractEvent({ requestId, httpStatus: 413, reason: "body_too_large" });
      return jsonError(
        `Request is too long (maximum ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters). Please shorten or split the message.`,
        413
      );
    }
  }

  // Parse request JSON safely.
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    logExtractEvent({ requestId, httpStatus: 400, reason: "invalid_json" });
    return jsonError("Invalid JSON request body.", 400);
  }

  const parsedRequest = ExtractRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    logExtractEvent({ requestId, httpStatus: 400, reason: "invalid_shape" });
    return jsonError("Request body must include an 'originalText' string.", 400);
  }

  const { originalText } = parsedRequest.data;
  const trimmedLength = originalText.trim().length;

  if (trimmedLength < MIN_INPUT_CHARS) {
    logExtractEvent({
      requestId,
      httpStatus: 400,
      reason: "too_short",
      chars: trimmedLength,
    });
    return jsonError(
      `Please paste a bit more detail (at least ${MIN_INPUT_CHARS} characters) so we can scope your request.`,
      400
    );
  }

  if (originalText.length > MAX_INPUT_CHARS) {
    logExtractEvent({
      requestId,
      httpStatus: 413,
      reason: "too_long",
      chars: originalText.length,
    });
    return jsonError(
      `Request is too long (maximum ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters). Please shorten or split the message.`,
      413
    );
  }

  // Run extraction (Groq -> Gemini -> Heuristic) with Zod validation gate.
  try {
    const outcome = await extractWithFallback(originalText);

    // Deterministic verification MUST run before returning any items to UI.
    const verified: ExtractResponse = {
      ...verify(outcome.result, originalText),
      outOfScope: verifyOutOfScopeItems(
        extractOutOfScopeCandidates(originalText),
        originalText,
      ),
    };

    const statusCounts = verified.items.reduce(
      (acc, item) => {
        acc[item.status] += 1;
        return acc;
      },
      { confirmed: 0, unclear: 0, missing: 0, unverified: 0 }
    );

    logExtractEvent({
      requestId,
      promptVersion: PROMPT_VERSION,
      provider: outcome.provider,
      fallbackFrom:
        outcome.fallbackFrom.length > 0 ? outcome.fallbackFrom.join(",") : "none",
      fallbackReasons:
        outcome.fallbackReasons.length > 0
          ? outcome.fallbackReasons.join(",")
          : "none",
      repairRetried: outcome.repairRetried,
      durationMs: Date.now() - startedAt,
      items: verified.items.length,
      confirmed: statusCounts.confirmed,
      unclear: statusCounts.unclear,
      missing: statusCounts.missing,
      unverified: statusCounts.unverified,
      httpStatus: 200,
    });

    return NextResponse.json(verified, { status: 200 });
  } catch (err) {
    if (err instanceof SchemaValidationError) {
      logExtractEvent({
        requestId,
        promptVersion: PROMPT_VERSION,
        provider: err.provider,
        durationMs: Date.now() - startedAt,
        httpStatus: 502,
        reason: "schema_validation_failed",
      });
      return jsonError(
        "AI extraction returned an invalid response format. Please try again.",
        502
      );
    }

    if (err instanceof ProviderRequestError) {
      logExtractEvent({
        requestId,
        promptVersion: PROMPT_VERSION,
        provider: err.provider,
        upstreamStatus: err.status,
        durationMs: Date.now() - startedAt,
        httpStatus: 502,
        reason: "provider_request_error",
      });
      return jsonError(
        "The extraction service rejected the request. Please try again later.",
        502
      );
    }

    logExtractEvent({
      requestId,
      promptVersion: PROMPT_VERSION,
      durationMs: Date.now() - startedAt,
      httpStatus: 503,
      reason: "unexpected_error",
    });
    return jsonError(
      "Extraction service is temporarily unavailable. Please try again.",
      503
    );
  }
}
