# BriefReady

**Team MakeNoMistakes** · CodeWarriors India 2026 (Round 3 in progress)  
**Turning messy client messages into evidence-grounded scoping briefs.**

> **Core Guarantee:** No verbatim quote ⇒ never `Confirmed`. Zero silent AI assumptions.  
> **Live App:** Deployed publicly on Vercel (no login or sign-up required). Full verification evidence is recorded in [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md).

- **Live App (Vercel):** https://briefready-sandy-eta.vercel.app (public link, no sign-in required)
- **Source Repository:** https://github.com/akash-taurus/BriefReady.git
- **Shared Data Contract:** [`lib/types.ts`](lib/types.ts)
- **Documentation & QA:** [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md) · [`docs/QA_FIXTURES.md`](docs/QA_FIXTURES.md) · [`docs/ROUND2_PDF_SECTIONS.md`](docs/ROUND2_PDF_SECTIONS.md) · [`docs/ROUND2_SUBMISSION_PACKET.md`](docs/ROUND2_SUBMISSION_PACKET.md) · [`docs/REPLY_DIFF_DESIGN.md`](docs/REPLY_DIFF_DESIGN.md) · [`docs/ROUND3_CONTRIBUTIONS.md`](docs/ROUND3_CONTRIBUTIONS.md) · [`design-system/07-round3-reply-jobs-signoff.md`](design-system/07-round3-reply-jobs-signoff.md)

## Round 3 improvements (not marked live until QA Pass)

These three improvements are implemented in the repo for the Round 3 window. They are **not** claimed as live on the public URL until Adhiraj records Pass on the deployed build. Member-level notes are in [`docs/ROUND3_CONTRIBUTIONS.md`](docs/ROUND3_CONTRIBUTIONS.md).

1. Reply re-analysis with quote-checked diffs and conflict choice — Mayank (`diffBrief`), Sudhanshu (reply extract), Keshav (UI), Shikhar (copy)
2. Saved client job records in browser `localStorage` (`briefready:jobs:v1`) — Akash (types), Keshav (workspace UI), Mayank (scope-addition matching)
3. Markdown download, print / Save as PDF, and WhatsApp `.txt` intake — Sudhanshu (parser and out-of-scope extract), Mayank (out-of-scope verify), Keshav (export UI), Shikhar (sign-off layout)

Hinglish / code-mixed support remains a stretch goal and is not shipped.

---

## Problem Statement

Freelancers, small agencies (2–10 people), and student dev teams routinely receive vague 1–3 sentence project requests over WhatsApp, email, or DMs (e.g., *"Build a modern website quickly."*). Acting on unclarified scope leads to unbilled rework, while asking a generic LLM to "write a scope brief" causes it to silently invent page counts, budgets, timelines, and deliverables the client never stated.

BriefReady extracts structured scope items from raw client text, **deterministically verifies every claim against exact verbatim substrings** of the original request in code, and surfaces unverified or vague items as `"To be confirmed"` alongside ready-to-send client clarification questions.

---

## Verified Round 2 MVP Features

All API, verification-engine, and unit-suite behaviours below are verified on the merged `main` build (`9b38297`, `62/62` node tests + `30/30` Vitest + live `https://briefready-sandy-eta.vercel.app/api/extract` checks); live browser spot-checks post-UI-redesign are tracked in [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md):

- [x] **Unified Command Composer & Input Guard (`InputPanel`):** Paste WhatsApp/email/DM text or load 4 built-in presets (`Vague 1-liner`, `5-page site`, `Messy WhatsApp`, `Clear spec`) with `Cmd/Ctrl+Enter` submit; inputs under 10 trimmed characters prompt inline without calling the API (`400` enforced server-side above `12,000` chars -> `413`).
- [x] **2-Step Processing State:** Displays `Extract structured requirements` -> `Verify verbatim quotes & numbers in code` and renders nothing before deterministic verification completes.
- [x] **Matte Graphite & Warm Paper SaaS UI:** Low-glare dark-first theme (`#151517` / `#1C1C1F`) with warm paper light mode (`#EFECE6` / `#F8F6F2`), View Transitions optical crossfade (`ThemeToggle`), custom `24x24` document-with-tick SVG mark + `BETA` pill, and symmetrical centered 5-step stepper (`1 Paste -> 5 Copy`).
- [x] **Split-Screen Evidence Review & Bidirectional Highlighting:** Original client message on the left with `<mark>` quote highlights; grouped `Confirmed`, `Unclear`, and `Missing / To be confirmed` cards, Deliverables checklist, and Questions preview on the right (`SplitReview`, `AuditList`, `BriefEditor`, `QuestionsPanel`).
- [x] **Deterministic Quote Verification (`verify()` R1–R6):** Rejects empty/short quotes (R1), hallucinated quotes (R2), number/date mismatches (R3), vague terms (R4), unstated fields (R5 -> `"To be confirmed"`), and instruction-only prompt injections (R6).
- [x] **Context-Aware Fields & Certainty Calibration:** Classifies project type (`website`, `app`, `branding`, `marketing`, `consultation`) to avoid forcing irrelevant templates and keeps tentative, approximate, or inferred claims `Unclear` (`PROMPT_VERSION = "1.2.2"`).
- [x] **Inline Editing & Copy-Ready Outputs:** Edit any brief item or deliverable inline (`Edited by user` badge kept separate from original quotes) and copy via separate **Copy for WhatsApp / Email** (plain numbered text) and **Copy Brief** buttons.
- [x] **Triple-Resilient Extraction & Local Persistence:** `Groq -> Gemini -> offline heuristic` fallback chain, browser-only `localStorage` draft recovery (`briefready:draft:v1`), and responsive `375px` mobile `Original | Brief & Audit` tabs.

---

## Tech Stack & 4-Step Pipeline

**Stack:** Next.js `16.5.3` (App Router, Turbopack) · React `19.3.1` · TypeScript `5.8` · Zod `^3.24.4` · `next/font/google` (`Inter` + `JetBrains Mono`) · Vercel · Custom CSS Design System (`app/globals.css`, matte dark/light tokens; legacy Paper & Signal reference specs archived in `design-system/`) · `tsx` (`node:test`) & Vitest `5.1.2`

```text
Raw Input (Browser)
  └─► 1. Structured JSON Extraction: POST /api/extract (prompt v1.2.1, context-aware by project type; Groq openai/gpt-oss-120b -> Gemini gemini-3.5-flash-lite -> Offline Heuristic)
        └─► 2. Schema Gate: Zod validation (lib/schema.ts, 1 bounded repair retry)
              └─► 3. Deterministic Quote Verification: verify() rules R1–R6 (lib/verification.ts — code, not prompt)
                    └─► 4. UI Render: Verified BriefItem[] + prioritised plain-text client questions
```

### Architecture Decision Log (D1–D5)

| ID | Decision | Alternative Rejected | Rationale |
|----|----------|----------------------|-----------|
| **D1** | Next.js App Router monolith (`app/api/extract`) | Separate backend service | Single Vercel deploy, shared [`lib/types.ts`](lib/types.ts), zero CORS/auth overhead |
| **D2** | Groq -> Gemini -> offline heuristic chain | Single LLM provider | Prevents judging-day API outage or rate-limit dead-ends |
| **D3** | Deterministic `verify()` in TypeScript code | Prompt-only self-verification | LLMs hallucinate quotes and numbers; code guarantees fail-closed truth |
| **D4** | Browser `localStorage` only (no auth/DB) | User accounts + Postgres | Meets zero-login judge rule and avoids storing client text server-side |
| **D5** | Unverified claims downgrade to `"To be confirmed"` | Showing unverified claims with warnings | Prevents freelancers from anchoring on AI-invented scope |

---

## Local Setup

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/akash-taurus/BriefReady.git
cd BriefReady
npm install
```

### 2. Configure Environment (`.env.local`)

Copy `.env.example` to `.env.local`. All keys are **server-side only** (never prefixed with `NEXT_PUBLIC_` and never committed to Git).

| Variable | Required | Default / Purpose |
|----------|----------|-------------------|
| `GROQ_API_KEY` | Recommended | Primary AI extraction provider (Groq) |
| `GEMINI_API_KEY` | Recommended | Fallback AI extraction provider (Google Gemini) |
| `GROQ_MODEL` | Optional | Defaults to `openai/gpt-oss-120b` ([`lib/providers.ts`](lib/providers.ts)) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite` ([`lib/providers.ts`](lib/providers.ts)) |

If both API keys are omitted or fail at runtime, `/api/extract` falls back to the offline deterministic heuristic extractor (still gated by `verify()`). *(Dev-only fault-injection flags `FORCE_GROQ_FAIL` / `FORCE_GEMINI_FAIL` are ignored when `NODE_ENV === "production"`.)*

### 3. Run Locally & Verify

```bash
npm run dev          # Start local dev server (http://localhost:3000)
npm run typecheck    # TypeScript check (tsc --noEmit)
npm test             # Run unit & backend suites (tsx --test tests/*.test.ts — 62 tests)
npm run test:vitest  # Run Vitest verification suite (__tests__/verification.test.ts — 30 tests)
npm run build        # Production build check (matches Vercel build)
```

---

## Privacy, Security & Human Oversight

- **No login, no server database:** BriefReady requires no sign-in and stores nothing in any server database.
- **Browser-only persistence:** Drafts (`briefready:draft:v1`) and theme preference (`briefready:theme:v1`) stay strictly in your browser's `localStorage` with strict shape validation on load (`lib/storage.ts`).
- **External AI transit:** When Groq or Gemini is active, pasted text is sent over HTTPS from the server route to the AI API for extraction. The composer explicitly reminds users: **`Local-only · Omit sensitive data`**.
- **Server-side keys only:** API credentials live strictly in server environment variables (`x-goog-api-key` header for Gemini; Bearer auth for Groq) and never appear in client HTML/JS bundles.
- **Nothing auto-sent:** BriefReady never sends WhatsApp messages or emails automatically; users review, edit, and copy text manually.
- **Explicit human edits:** Any field modified by the user is tagged `"Edited by user"` so human judgement remains visually distinct from verbatim client quotes.

---

## External Services & AI Disclosures

- **Frameworks & Libraries:** Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.8`, Zod `^3.24.4`, `next/font/google` (`Inter`, `JetBrains Mono`), `tsx` + Vitest `5.1.2` (tests). Zero Tailwind/shadcn runtime dependencies in the shipped CSS (`app/globals.css`).
- **AI Models & APIs:** Groq (`openai/gpt-oss-120b` default, primary) and Google Gemini (`gemini-3.5-flash-lite` default, fallback), plus a deterministic offline heuristic extractor. Extraction prompt `v1.2.1` enforces untrusted-data fencing, project-type adaptation, and certainty calibration.
- **Hosting:** Vercel (`https://briefready-sandy-eta.vercel.app`).
- **AI Coding Tools:** AI coding assistants were used during development for scaffolding, UI redesign iterations, documentation, and test generation; all verification rules and QA results are validated against deterministic unit suites and live deployed API behaviour.

---

## Known Limitations

1. **Quote match ≠ semantic certainty:** A verbatim substring match proves the words exist in the original request, not that the AI interpreted intent perfectly — which is why `sourceQuote` is always displayed beside `Confirmed` items for human review.
2. **Offline heuristic is narrower than LLM extraction:** When both AI providers are unavailable, rule-based extraction has lower recall on nuanced phrasing (though it still passes through `verify()`).
3. **Single-device `localStorage`:** Drafts persist in the active browser only and do not sync across devices.
4. **External API transit:** Full LLM extraction requires outbound server-to-API connectivity and valid keys.

---

## Future Prospects / Round 3 Roadmap

### Near-Term (Round 3)
Implemented in this repo. Live claims wait for Adhiraj's deployed-URL Pass in [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md). Owners are listed in [`docs/ROUND3_CONTRIBUTIONS.md`](docs/ROUND3_CONTRIBUTIONS.md).

1. **Round-trip client reply re-analysis diffing:** Paste a client's follow-up reply to transition answered items (`Missing -> Confirmed`) with verbatim reply quotes without overwriting `Edited by user` fields ([`docs/REPLY_DIFF_DESIGN.md`](docs/REPLY_DIFF_DESIGN.md)). Owners: Mayank, Sudhanshu, Keshav, Shikhar.
2. **Saved client job records & statuses:** Multi-brief workspace tracking jobs across `Draft` / `Awaiting reply` / `Confirmed` without adding client logins. Owners: Akash, Keshav, Mayank.
3. **Sign-off exports & intake:** Markdown download, print / Save as PDF, WhatsApp `.txt` chat-export upload, and explicit out-of-scope lines. Owners: Sudhanshu, Mayank, Keshav, Shikhar. Hinglish / code-mixed normalisation remains a stretch goal and is not shipped.

### Longer-Term
- Optional cloud sync and shared workspaces for small 2–10 person studios.
- Post-kickoff scope-change diffing to compare mid-project client requests against the original signed brief.

---

## Team MakeNoMistakes

| Member | Role | Primary Ownership |
|--------|------|-------------------|
| **Akash Maheshwari** | Team Lead & Architecture | [`lib/types.ts`](lib/types.ts) Round 3 contracts (`JobRecord`, `ReplyDiff`, `OutOfScopeItem`), architecture decisions, CI gate, Vercel deploy, final submission PDF |
| **Keshav Bhandari** | Frontend Lead | Page shell, split-screen review, brief editor, copy actions, Round 3 reply panel, job workspace, Markdown/print export, `.txt` upload, `localStorage` jobs |
| **Shikhar Gupta** | UI/UX & Interactive Features | [`design-system/`](design-system/README.md) tokens, badge & highlight specs, Round 3 reply/job/sign-off copy in [`design-system/07-round3-reply-jobs-signoff.md`](design-system/07-round3-reply-jobs-signoff.md) and [`lib/copy.ts`](lib/copy.ts) |
| **Sudhanshu Sharma** | Backend & AI Pipeline | [`app/api/extract/route.ts`](app/api/extract/route.ts), [`lib/prompts.ts`](lib/prompts.ts) (`1.2.2`), [`lib/whatsapp.ts`](lib/whatsapp.ts), [`lib/outOfScopeExtract.ts`](lib/outOfScopeExtract.ts), fallback chain |
| **Mayank Kumar Chauhan** | Verification & Core Logic | [`lib/verification.ts`](lib/verification.ts) (`verify`, `diffBrief`, hedge filtering), [`lib/heuristic.ts`](lib/heuristic.ts), verification unit suites |
| **Adhiraj Thakur** | Research, QA, Docs & Frontend UI Redesign | Round 2 UI redesign, plus [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md), [`docs/QA_FIXTURES.md`](docs/QA_FIXTURES.md) T10–T14, [`docs/ROUND3_CONTRIBUTIONS.md`](docs/ROUND3_CONTRIBUTIONS.md), [`README.md`](README.md) |
