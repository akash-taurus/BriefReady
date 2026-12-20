# BriefReady

**Team MakeNoMistakes** · CodeWarriors India 2026 (Round 2)  
**Turning vague client requests into evidence-grounded scoping briefs.**

> **Core Guarantee:** No verbatim quote ⇒ never `Confirmed`. Zero silent AI assumptions.  
> **Phase 1 Notice:** This README is prepared ahead of the Gate 2/Gate 4 Vercel deployment. Live URL, exact merged model IDs, and verified feature statuses will be updated in Phase 2 after running [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md) against the deployed build.

- **Live App (Vercel):** `[TBD — pending DEP1 deployment]` (public link, no sign-in required)
- **Shared Data Contract:** [`lib/types.ts`](lib/types.ts)
- **QA Artifacts:** [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md) · [`docs/QA_FIXTURES.md`](docs/QA_FIXTURES.md) · [`docs/ROUND2_PDF_SECTIONS.md`](docs/ROUND2_PDF_SECTIONS.md)

---

## Problem Statement

Freelancers, small agencies, and student dev teams routinely receive vague 1–3 sentence project requests over WhatsApp, email, or DMs (e.g., *"Build a modern website quickly"*). Acting on unclarified scope leads to unbilled rework, while asking a generic LLM to "write a scope brief" causes it to silently invent page counts, timelines, and deliverables the client never stated.

BriefReady extracts structured scope items from raw client text, **deterministically verifies every claim against exact verbatim substrings** of the original request, and surfaces unverified or vague items as `"To be confirmed"` alongside ready-to-send client clarification questions.

---

## Core MVP Features *(Pending Q1 Verification on Deployed Build)*

- [ ] **Paste & Guard (`InputPanel`):** Paste client WhatsApp/email/DM text or load a built-in sample; empty/too-short inputs prompt inline without calling the API.
- [ ] **2-Step Processing:** Displays `Extracting` → `Verifying` progress and renders nothing until deterministic verification completes.
- [ ] **Split-Screen Evidence Review:** Original client text on the left with `<mark>` quote highlights; grouped `Confirmed`, `Unclear`, and `Missing / To be confirmed` items on the right.
- [ ] **Interactive Highlighting & Inline Editing:** Click items to locate quotes; edit any field or checklist item inline (tagged `"Edited by user"` without altering original quote evidence).
- [ ] **Copy-Ready Outputs:** Separate **Copy for WhatsApp / Email** (plain numbered questions) and **Copy Brief** actions.
- [ ] **Offline-Resilient Extraction:** `Groq → Gemini Flash → offline heuristic` fallback chain with `localStorage` draft persistence, mobile `375px` tab layout, and dark mode.

---

## Tech Stack & 4-Step Pipeline

**Stack:** Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · Zod · Vercel

```text
Raw Input (Browser)
  └─► 1. Structured JSON Extraction: POST /api/extract (Groq GPT-OSS 120B → Gemini Flash → Heuristic)
        └─► 2. Schema Gate: Zod validation (lib/types.ts)
              └─► 3. Deterministic Quote Verification: verify() rules R1–R5 (code, not prompt)
                    └─► 4. UI Render: Verified BriefItem[] + prioritised client questions
```

### Architecture Decision Log (D1–D5)

| ID | Decision | Alternative Rejected | Rationale |
|----|----------|----------------------|-----------|
| **D1** | Next.js App Router monolith (`app/api/extract`) | Separate backend service | Single Vercel deploy, shared [`lib/types.ts`](lib/types.ts), zero CORS/auth overhead |
| **D2** | Groq → Gemini Flash → offline heuristic chain | Single LLM provider | Prevents judging-day API outage or rate-limit dead-ends |
| **D3** | Deterministic `verify()` in TypeScript code | Prompt-only self-verification | LLMs hallucinate quotes and numbers; code guarantees fail-closed truth |
| **D4** | Browser `localStorage` only (no auth/DB) | User accounts + Postgres | Meets zero-login judge rule and avoids storing client text server-side |
| **D5** | Unverified claims downgrade to `"To be confirmed"` | Showing unverified claims with warnings | Prevents users from anchoring on AI-invented scope |

---

## Local Setup

> **Note:** Setup commands apply once the Next.js app is scaffolded (`package.json`, `app/`, `lib/`).

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (`.env.local`)

Copy `.env.example` to `.env.local`. All keys are **server-side only** (never prefixed with `NEXT_PUBLIC_` and never committed to Git).

| Variable | Required | Purpose |
|----------|----------|---------|
| `GROQ_API_KEY` | Recommended | Primary AI extraction provider (Groq) |
| `GEMINI_API_KEY` | Recommended | Fallback AI extraction provider (Google Gemini) |
| `GROQ_MODEL` | Optional | Override default Groq model ID |
| `GEMINI_MODEL` | Optional | Override default Gemini model ID |

If both API keys are omitted or fail at runtime, `/api/extract` falls back to the offline rule-based heuristic extractor (still gated by `verify()`).

### 3. Run Locally & Test

```bash
npm run dev      # Start local dev server (http://localhost:3000)
npm run build    # Production build check (matches Vercel build)
npm test         # Run verification & unit test suite
```

---

## Privacy & Human Oversight

- **No login, no server database:** BriefReady requires no sign-in and stores nothing on any server.
- **Browser-only persistence:** Drafts (`BriefDraft`) are saved strictly in your browser's `localStorage`.
- **External AI transit:** When Groq or Gemini is active, pasted text is sent over HTTPS from the server route to the AI API for extraction. The UI explicitly advises users to **omit sensitive/confidential client data**.
- **Server-side keys only:** API credentials live exclusively in server environment variables and are never shipped in client bundles.
- **Nothing auto-sent:** BriefReady never sends WhatsApp messages or emails automatically; users review and copy text manually.
- **Explicit human edits:** Any field modified by the user in the Brief Editor is tagged `"Edited by user"` so human judgement remains visually distinct from verbatim client quotes.

---

## Disclosures

- **Frameworks & Libraries:** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Zod.
- **AI Models & APIs:** Groq (GPT-OSS 120B primary) and Google Gemini Flash (fallback), plus a deterministic offline heuristic extractor.
- **Hosting:** Vercel.
- **AI Coding Tools:** AI coding assistants were used during development for scaffolding, documentation, and test generation; all verification logic and QA results are validated against deterministic tests and live deployed behaviour.

---

## Known Limitations

1. **Quote match ≠ semantic certainty:** A verbatim substring match proves the words exist in the original request, not that the AI interpreted their intent correctly — which is why `sourceQuote` is always displayed beside `Confirmed` items for human review.
2. **Heuristic fallback is narrower than LLM extraction:** When both AI providers are unavailable, the offline heuristic catches common patterns and vague terms but has lower recall on complex phrasing.
3. **Single-device `localStorage`:** Drafts persist in the current browser only and do not sync across devices.
4. **External API transit:** Full LLM extraction requires outbound server-to-API connectivity and valid keys.

---

## Round 3 Roadmap *(Planned — Not Shipped in Round 2)*

1. **Reply re-analysis diffing:** Paste a client's follow-up reply to transition `Missing` → `Confirmed` while preserving `editedByUser` fields.
2. **Saved client job records:** Multi-brief workspace with statuses (`draft` / `awaiting` / `confirmed`).
3. **Sign-off exports & chat intake:** PDF/Markdown brief export and `.txt` WhatsApp chat export ingestion.

---

## Team MakeNoMistakes

| Member | Role | Primary Ownership |
|--------|------|-------------------|
| **Akash Maheshwari** | Team Lead & Architecture | [`lib/types.ts`](lib/types.ts), architecture decisions, Vercel deploy, final submission |
| **Keshav Bhandari** | Frontend Lead | `app/page.tsx`, split-screen review, editor, copy actions, `localStorage`, mobile/dark UI |
| **Shikhar Gupta** | UI/UX & Interactive | Design tokens, `StatusBadge` spec, highlight interaction spec, copy templates, A11y |
| **Sudhanshu Sharma** | Backend & AI Pipeline | `app/api/extract/route.ts`, `lib/prompts.ts`, `lib/providers.ts`, fallback chain |
| **Mayank Kumar Chauhan** | Verification & Core Logic | `lib/normalize.ts`, `lib/verification.ts` (R1–R5), `lib/heuristic.ts` lexicon, unit tests |
| **Adhiraj Thakur** | Research, QA & Docs | `docs/QA_TEST_LOG.md`, `docs/QA_FIXTURES.md`, `README.md`, `docs/ROUND2_PDF_SECTIONS.md` |
