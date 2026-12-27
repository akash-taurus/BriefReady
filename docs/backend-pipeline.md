# BriefReady — Backend & AI Pipeline (Packet #5 Technical Details)

**Owner:** Sudhanshu Sharma — Backend & AI Pipeline (co-owned heuristic & verification contract with Mayank Kumar Chauhan)
**Contract:** Frozen v1 [lib/types.ts](../lib/types.ts) (unmodified) · **Prompt version:** `1.2.1` (context-aware by project type + certainty calibration — see `lib/projectType.ts`)

## Stack

- **Runtime / API:** Next.js App Router Route Handler (`app/api/extract/route.ts`, `runtime = "nodejs"`)
- **Validation:** Zod (`lib/schema.ts`), compile-time locked to `lib/types.ts` via `satisfies`
- **Primary LLM:** Groq API (`openai/gpt-oss-120b`), `temperature: 0`, `reasoning_format: "parsed"`, `reasoning_effort: "low"`, JSON mode
- **Fallback LLM:** Google Gemini API (`gemini-3.5-flash-lite`), `temperature: 0`, `responseMimeType: "application/json"`, `responseSchema`, `x-goog-api-key` header auth
- **Offline Last-Resort Fallback:** Deterministic heuristic extractor (`lib/heuristic.ts`)
- **Verification Gate:** Deterministic Quote-Verification Engine (`lib/verification.ts`, Rules R1–R6) using shared `normalize()` (`lib/normalize.ts`)

## Four-Step Pipeline

1. **Input Guard (`POST /api/extract`):** Early `Content-Length` check (`64,000` bytes), strict JSON parsing, `originalText` string check, min trimmed length `10` chars (`400`), max length `12,000` chars (`413`).
2. **Structured Extraction + Fallback (`lib/providers.ts`):**
   - Calls Groq → on availability failure (`missing_key`, dev `forced_fail`, `timeout` at 15s, `network`, `429`, `5xx`, `401`/`403`) falls back to Gemini → on availability failure falls back to `runHeuristic()`.
   - Identical system prompt + user message (`<<<CLIENT TEXT>>>...<<</CLIENT TEXT>>>`) sent to both LLM providers.
   - **Context-aware extraction (v1.2.1):** the prompt first classifies project type (website/app/branding/marketing/consultation) and extracts only type-relevant fields; the shared `detectProjectType()` in `lib/projectType.ts` also gates the heuristic's missing-field specs and the verifier wrapper's irrelevant-field policy. No fixed generic template (e.g. no Pages field forced onto branding/consultation projects).
   - **Certainty calibration (v1.2.1):** quote existence ≠ semantic commitment. Tentative options (considering/might/maybe/exploring), approximate deadlines (around/preferably/next month), and merely inferred audiences are downgraded to `unclear` in `verify()` even when their quote verifies verbatim; only committed facts with firm dates and explicitly stated audiences can be `confirmed`.
   - Single bounded Zod repair retry on malformed JSON or schema mismatch; second failure returns `502` (never forwards unvalidated JSON, never retries infinitely).
3. **Deterministic Verification (`lib/verification.ts`):**
   - Runs **after** extraction + Zod validation and **before** returning JSON to the browser.
   - Enforces R1 (empty/short quote rejected), R2 (normalized verbatim substring match), R3 (all numbers/dates in `value` and `numbersOrDates` must appear in `sourceQuote`), R4 (vague/subjective terms → `unclear`), R5 (unstated fields → `missing` / `"To be confirmed"`), R6 (quotes that appear only inside instruction-like text → `unverified`). Leftover lexicon hits are promoted to Unclear items when a provider lists `vagueTerms` without emitting those items.
4. **Structured Response (`200 OK`):** Returns strictly typed `ExtractResponse` (`{ items, vagueTerms, missingFields, questions }`).

## Environment Variables (Server-Only)

| Variable | Default | Purpose |
|---|---|---|
| `GROQ_API_KEY` | — | Groq API key (never `NEXT_PUBLIC_*`) |
| `GEMINI_API_KEY` | — | Google Gemini API key (never `NEXT_PUBLIC_*`) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Optional Groq model override |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Optional Gemini model override |
| `FORCE_GROQ_FAIL` | unset | Dev/test fault injection (`1`/`true`); ignored when `NODE_ENV=production` |
| `FORCE_GEMINI_FAIL` | unset | Dev/test fault injection (`1`/`true`); ignored when `NODE_ENV=production` |

## HTTP Status & Error Map

Every error returns `{ "error": "..." }` JSON only — no stack traces, no raw upstream responses, no API keys.

| Status | Meaning |
|---|---|
| `200` | Verified `ExtractResponse` safe to render |
| `400` | Invalid JSON body, missing `originalText`, or trimmed text `< 10` characters |
| `413` | Request body `> 64,000` bytes or `originalText > 12,000` characters |
| `502` | Provider failed Zod schema validation after 1 repair retry, or non-retryable `4xx` config error |
| `503` | Unexpected server error (e.g., heuristic itself threw) |

## Security, Privacy & Limitation Disclosure

- **Zero server storage:** Pasted text is processed in memory and never stored server-side.
- **No message logging:** Server logs record metadata only (`requestId`, `promptVersion`, `provider`, `fallbackFrom`, `fallbackReasons`, `repairRetried`, `durationMs`, status counts, `httpStatus`).
- **Key isolation:** Keys are read only inside `lib/providers.ts` on the Node.js server runtime; Gemini auth uses `x-goog-api-key` header rather than URL query strings.
- **Prompt-injection fencing:** Client text is wrapped inside `<<<CLIENT TEXT>>>...<<</CLIENT TEXT>>>` and explicitly marked untrusted data.
- **Verification limitation:** A matching verbatim quote proves the words exist in the original message, not that the AI interpreted them correctly. Every quote is returned beside its item for human review.

## Evidence Logs (Adhiraj T8 / T9)

Captured locally against `next dev` (`2026-12-20`) with `FORCE_GROQ_FAIL=1` and `FORCE_GEMINI_FAIL=1` (zero pasted text or secrets logged):

```text
[extract] requestId=6ceb3869 promptVersion=1.0.0 provider=heuristic fallbackFrom=groq,gemini fallbackReasons=groq:forced_fail,gemini:forced_fail repairRetried=false durationMs=6 items=6 confirmed=0 unclear=2 missing=4 unverified=0 httpStatus=200
[extract] requestId=38ab833f promptVersion=1.0.0 provider=heuristic fallbackFrom=groq,gemini fallbackReasons=groq:forced_fail,gemini:forced_fail repairRetried=false durationMs=2 items=7 confirmed=5 unclear=0 missing=2 unverified=0 httpStatus=200
[extract] requestId=686082c2 httpStatus=400 reason=too_short chars=0
[extract] requestId=dc59a086 httpStatus=400 reason=too_short chars=2
[extract] requestId=10185e13 httpStatus=413 reason=too_long chars=13000
```

Captured from automated route tests (`npm test`):

```text
[extract] requestId=0d99f14c httpStatus=400 reason=invalid_json
[extract] requestId=27981061 httpStatus=400 reason=too_short chars=2
[extract] requestId=f7648b86 httpStatus=413 reason=too_long chars=12001
[extract] requestId=abe53f4c httpStatus=413 reason=body_too_large
[extract] requestId=caa084eb promptVersion=1.0.0 provider=heuristic fallbackFrom=groq,gemini fallbackReasons=groq:missing_key,gemini:missing_key repairRetried=false durationMs=1 items=6 confirmed=0 unclear=2 missing=4 unverified=0 httpStatus=200
[extract] requestId=4436ae6a promptVersion=1.0.0 provider=groq durationMs=1 httpStatus=502 reason=schema_validation_failed
```

Note: Live Groq → Gemini (real API keys) verification has not been run yet because `.env.local` is not configured in this workspace; add `GROQ_API_KEY` and `GEMINI_API_KEY` to `.env.local` (and Vercel env vars for DEP1) to capture real-provider T8 logs.

## Round 3 Pipeline Additions (Prompt `1.2.2`)

- **Prompt Upgrade (`1.2.2`):** Updated `PROMPT_VERSION` in `lib/prompts.ts` so conversational hedges remain in `vagueTerms` instead of spawning extra `Style / Clarity` cards, and reply messages run through the same `/api/extract` endpoint before deterministic `diffBrief()` verification against the reply text.
- **Verified Out-of-Scope Extraction (`lib/outOfScopeExtract.ts`):** Attaches optional `outOfScope` items on `ExtractResponse` verified deterministically via `verifyOutOfScopeItems()` in `lib/verification.ts`.
- **WhatsApp `.txt` Ingestion (`lib/whatsapp.ts`):** Strips WhatsApp timestamps and sender names, rejects empty or binary files (`isLikelyBinaryBytes`), gracefully accepts untimestamped `.txt` files, and windows exports longer than `12,000` characters (`MAX_UPLOAD_TAIL_BYTES`).
