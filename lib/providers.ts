/**
 * BriefReady — LLM Provider Orchestration & Fallback Chain (S1b / S2a / S2b)
 * Owner: Sudhanshu Sharma (Backend & AI Pipeline)
 *
 * Fallback chain: Groq (openai/gpt-oss-120b) -> Gemini (gemini-3.5-flash-lite)
 *                 -> deterministic offline heuristic extractor.
 *
 * Security & privacy invariants:
 * - Server-side only; keys come strictly from env (never NEXT_PUBLIC_*).
 * - Gemini key passed via `x-goog-api-key` header (never URL query param).
 * - Error messages never include pasted client text, raw outputs, or API keys.
 * - Dev fault-injection flags (FORCE_GROQ_FAIL / FORCE_GEMINI_FAIL) are strictly
 *   ignored when NODE_ENV === "production".
 */

import { runHeuristic } from "./heuristic";
import {
  EXTRACTION_SYSTEM_PROMPT,
  GEMINI_RESPONSE_SCHEMA,
  buildExtractionUserMessage,
  buildRepairUserMessage,
} from "./prompts";
import {
  ExtractionResultSchema,
  formatZodIssues,
  parseJsonCandidate,
} from "./schema";
import type { ExtractionResult } from "./types";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_TIMEOUT_MS = 15_000;

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_API_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/models";

export type ProviderName = "groq" | "gemini" | "heuristic";

export type UnavailableReason =
  | "missing_key"
  | "forced_fail"
  | "timeout"
  | "network"
  | "http_429"
  | "http_5xx"
  | "http_auth";

export class ProviderUnavailableError extends Error {
  readonly provider: ProviderName;
  readonly reason: UnavailableReason;

  constructor(provider: ProviderName, reason: UnavailableReason, message?: string) {
    super(message ?? `${provider} unavailable (${reason})`);
    this.name = "ProviderUnavailableError";
    this.provider = provider;
    this.reason = reason;
  }
}

export class SchemaValidationError extends Error {
  readonly provider: ProviderName;
  readonly issuesSummary: string;

  constructor(provider: ProviderName, issuesSummary: string) {
    super(`${provider} failed schema validation after retry`);
    this.name = "SchemaValidationError";
    this.provider = provider;
    this.issuesSummary = issuesSummary;
  }
}

export class ProviderRequestError extends Error {
  readonly provider: ProviderName;
  readonly status: number;

  constructor(provider: ProviderName, status: number) {
    super(`${provider} rejected request with status ${status}`);
    this.name = "ProviderRequestError";
    this.provider = provider;
    this.status = status;
  }
}

export interface ProviderDeps {
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
  timeoutMs?: number;
}

export interface ProviderCallResult {
  result: ExtractionResult;
  repairRetried: boolean;
}

export interface ExtractionOutcome {
  result: ExtractionResult;
  provider: ProviderName;
  fallbackFrom: ProviderName[];
  fallbackReasons: string[];
  repairRetried: boolean;
  durationMs: number;
}

function isForcedFail(
  env: Record<string, string | undefined>,
  flagName: "FORCE_GROQ_FAIL" | "FORCE_GEMINI_FAIL"
): boolean {
  if (env.NODE_ENV === "production") return false;
  const raw = env[flagName]?.trim().toLowerCase();
  return raw === "1" || raw === "true";
}

function classifyHttpError(provider: ProviderName, status: number): Error {
  if (status === 429) {
    return new ProviderUnavailableError(provider, "http_429");
  }
  if (status >= 500 && status <= 599) {
    return new ProviderUnavailableError(provider, "http_5xx");
  }
  if (status === 401 || status === 403) {
    return new ProviderUnavailableError(provider, "http_auth");
  }
  return new ProviderRequestError(provider, status);
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  provider: ProviderName
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ProviderUnavailableError(provider, "timeout");
    }
    throw new ProviderUnavailableError(provider, "network");
  } finally {
    clearTimeout(timer);
  }
}

function validateExtractionText(
  rawText: string
): { ok: true; data: ExtractionResult } | { ok: false; summary: string } {
  const parsed = parseJsonCandidate(rawText);
  if (!parsed.ok) {
    return { ok: false, summary: `JSON parse failed (${parsed.error})` };
  }
  const validated = ExtractionResultSchema.safeParse(parsed.data);
  if (!validated.success) {
    return { ok: false, summary: formatZodIssues(validated.error) };
  }
  return { ok: true, data: validated.data };
}

/**
 * Shared single-bounded-retry wrapper for LLM providers (S1b).
 * Calls `callOnce(userMessage)` once, validates via Zod, and on JSON/Zod
 * failure retries ONCE with `buildRepairUserMessage`. Second failure throws
 * `SchemaValidationError` (maps to HTTP 502; never loops forever).
 */
async function callWithSingleRepairRetry(
  provider: ProviderName,
  originalText: string,
  callOnce: (userMessage: string) => Promise<string>
): Promise<ProviderCallResult> {
  const firstText = await callOnce(buildExtractionUserMessage(originalText));
  const firstCheck = validateExtractionText(firstText);
  if (firstCheck.ok) {
    return { result: firstCheck.data, repairRetried: false };
  }

  const repairedText = await callOnce(
    buildRepairUserMessage(originalText, firstCheck.summary)
  );
  const repairCheck = validateExtractionText(repairedText);
  if (repairCheck.ok) {
    return { result: repairCheck.data, repairRetried: true };
  }

  throw new SchemaValidationError(provider, repairCheck.summary);
}

interface GroqResponsePayload {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

/**
 * Calls Groq Chat Completions API with the shared fixed prompt and JSON mode.
 * Sets `reasoning_format: "parsed"` (required for openai/gpt-oss-120b in JSON
 * mode; "raw" causes HTTP 400) and `reasoning_effort: "low"` so thinking tokens
 * never exhaust `max_completion_tokens`.
 */
export async function runGroq(
  originalText: string,
  deps: ProviderDeps = {}
): Promise<ProviderCallResult> {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (isForcedFail(env, "FORCE_GROQ_FAIL")) {
    throw new ProviderUnavailableError("groq", "forced_fail");
  }

  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new ProviderUnavailableError("groq", "missing_key");
  }

  const model = env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;

  return callWithSingleRepairRetry("groq", originalText, async (userMessage) => {
    const response = await fetchWithTimeout(
      fetchImpl,
      GROQ_CHAT_COMPLETIONS_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_completion_tokens: 4096,
          reasoning_format: "parsed",
          reasoning_effort: "low",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
            { role: "user", content: userMessage },
          ],
        }),
      },
      timeoutMs,
      "groq"
    );

    if (!response.ok) {
      throw classifyHttpError("groq", response.status);
    }

    let payload: GroqResponsePayload;
    try {
      payload = (await response.json()) as GroqResponsePayload;
    } catch {
      return "";
    }

    const content = payload?.choices?.[0]?.message?.content;
    return typeof content === "string" ? content : "";
  });
}

interface GeminiResponsePart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: GeminiResponsePart[];
    };
  }>;
}

/**
 * Calls Google Gemini Flash generateContent REST API with identical prompt
 * and schema. Passes API key via `x-goog-api-key` header (never query string)
 * and strips any `thought: true` parts before JSON parsing.
 */
export async function runGemini(
  originalText: string,
  deps: ProviderDeps = {}
): Promise<ProviderCallResult> {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (isForcedFail(env, "FORCE_GEMINI_FAIL")) {
    throw new ProviderUnavailableError("gemini", "forced_fail");
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ProviderUnavailableError("gemini", "missing_key");
  }

  const model = env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const url = `${GEMINI_API_BASE_URL}/${encodeURIComponent(model)}:generateContent`;

  return callWithSingleRepairRetry("gemini", originalText, async (userMessage) => {
    const response = await fetchWithTimeout(
      fetchImpl,
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: EXTRACTION_SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userMessage }],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 4096,
            responseMimeType: "application/json",
            responseSchema: GEMINI_RESPONSE_SCHEMA,
          },
        }),
      },
      timeoutMs,
      "gemini"
    );

    if (!response.ok) {
      throw classifyHttpError("gemini", response.status);
    }

    let payload: GeminiResponsePayload;
    try {
      payload = (await response.json()) as GeminiResponsePayload;
    } catch {
      return "";
    }

    const parts = payload?.candidates?.[0]?.content?.parts ?? [];
    return parts
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text as string)
      .join("");
  });
}

/**
 * Executes the extraction fallback chain:
 *   Groq -> Gemini -> offline heuristic
 *
 * Schema validation errors (after 1 bounded retry) and non-retryable 400
 * config errors propagate as 502 instead of silently masking malformed output.
 * Provider availability failures (missing key, dev forced fail, timeout,
 * network error, 429, 5xx, 401/403) fall back to the next provider cleanly.
 */
export async function extractWithFallback(
  originalText: string,
  deps: ProviderDeps = {}
): Promise<ExtractionOutcome> {
  const startedAt = Date.now();
  const fallbackFrom: ProviderName[] = [];
  const fallbackReasons: string[] = [];

  // 1. Primary: Groq (openai/gpt-oss-120b)
  try {
    const groqOutcome = await runGroq(originalText, deps);
    return {
      result: groqOutcome.result,
      provider: "groq",
      fallbackFrom,
      fallbackReasons,
      repairRetried: groqOutcome.repairRetried,
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (err instanceof ProviderUnavailableError) {
      fallbackFrom.push("groq");
      fallbackReasons.push(`groq:${err.reason}`);
    } else {
      throw err;
    }
  }

  // 2. Secondary: Google Gemini Flash
  try {
    const geminiOutcome = await runGemini(originalText, deps);
    return {
      result: geminiOutcome.result,
      provider: "gemini",
      fallbackFrom,
      fallbackReasons,
      repairRetried: geminiOutcome.repairRetried,
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (err instanceof ProviderUnavailableError) {
      fallbackFrom.push("gemini");
      fallbackReasons.push(`gemini:${err.reason}`);
    } else {
      throw err;
    }
  }

  // 3. Last resort: deterministic offline heuristic (validated via identical Zod schema)
  const rawHeuristic = runHeuristic(originalText);
  const validatedHeuristic = ExtractionResultSchema.safeParse(rawHeuristic);
  if (!validatedHeuristic.success) {
    throw new SchemaValidationError(
      "heuristic",
      formatZodIssues(validatedHeuristic.error)
    );
  }

  return {
    result: validatedHeuristic.data,
    provider: "heuristic",
    fallbackFrom,
    fallbackReasons,
    repairRetried: false,
    durationMs: Date.now() - startedAt,
  };
}
