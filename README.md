# BriefReady

**Team MakeNoMistakes** · CodeWarriors India 2026 (Round 3)  
**Turning messy client messages, follow-up replies, and WhatsApp exports into verified scoping briefs.**

> **Core Guarantee:** No verbatim quote ⇒ never `Confirmed`. Zero silent AI assumptions, and user edits (`Edited by user`) are never silently overwritten.  
> **Live App:** Deployed publicly on Vercel (no login or sign-up required). Full live verification evidence is recorded in [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md).

- **Live App (Vercel):** https://briefready-sandy-eta.vercel.app (public link, no sign-in required)
- **Source Repository:** https://github.com/akash-taurus/BriefReady.git
- **Shared Data Contract:** [`lib/types.ts`](lib/types.ts)
- **Documentation & QA:** [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md) · [`docs/QA_FIXTURES.md`](docs/QA_FIXTURES.md) · [`docs/ROUND3_CONTRIBUTIONS.md`](docs/ROUND3_CONTRIBUTIONS.md) · [`docs/ROUND3_PDF_PATCH.md`](docs/ROUND3_PDF_PATCH.md) · [`docs/SUBMISSION_FORM_COPY.md`](docs/SUBMISSION_FORM_COPY.md) · [`docs/REPLY_DIFF_DESIGN.md`](docs/REPLY_DIFF_DESIGN.md) · [`design-system/07-round3-reply-jobs-signoff.md`](design-system/07-round3-reply-jobs-signoff.md)

---

## 2-Minute Judge Demo Flow

1. **Try a messy or vague request:** Click **`Sample .txt`** (parses a timestamped WhatsApp export) or **`Vague 1-liner`**, then click **Analyze request** (`Cmd/Ctrl+Enter`).
2. **Audit quotes & gaps:** Click any `Confirmed` / `Unclear` card on the right to jump to its highlighted quote on the left; unstated fields stay **`To be confirmed`**, and any excluded scope appears under **`Out of scope`**.
3. **Edit inline:** Click **Edit** on any field or checklist item to add an explicit **`Edited by user`** tag (and rename/set job status inline in the **`Saved jobs`** sidebar).
4. **Test Round-Trip Reply & Scope Additions:** Open the **`Reply`** tab, click **`Try T10 reply`** or **`Try conflicting reply`** (resolve conflicts via `Keep current` / `Accept reply` without losing edits), or switch the job status to `Confirmed` and click **`Try scope addition`**.
5. **Export & Share:** Use the sticky top **`Copy ▾`** menu (`Copy for WhatsApp / Email` / `Copy Brief`) or **`Export ▾`** menu (`Download Markdown` / `Print / Save as PDF` for a white-paper client sign-off sheet).

---

## Screenshots

<!-- Drop 3 PNGs into docs/screenshots/ and uncomment to preview inline:
![Split-screen quote audit in Matte Graphite dark mode](docs/screenshots/audit-dark.png)
![Client reply diff & conflict chooser](docs/screenshots/reply-diff.png)
![Print / Save as PDF sign-off view](docs/screenshots/print-signoff.png)
-->
- Planned screenshot slots: `docs/screenshots/audit-dark.png` · `docs/screenshots/reply-diff.png` · `docs/screenshots/print-signoff.png`

---

## Problem Statement

Freelancers, small studios (2–10 people), and student dev teams routinely receive vague 1–3 sentence project requests over WhatsApp, email, or DMs (e.g., *"Build a modern website quickly."*). Acting on unclarified scope leads to unbilled rework, while asking a generic LLM to "write a scope brief" causes it to silently invent page counts, budgets, timelines, and deliverables the client never stated.

BriefReady extracts structured scope items from raw client text, **deterministically verifies every claim against exact verbatim substrings** of the source text in TypeScript, flags vague wording as `Unclear`, marks unstated fields `"To be confirmed"`, and carries the brief forward through client replies, multi-job tracking, and sign-off exports.

---

## Shipped Features (Round 2 + Round 3)

### Core Grounded Scoping (Round 2)
- **Unified Command Composer & Input Guard (`InputPanel`):** Paste WhatsApp/email/DM text or load built-in presets (`Vague 1-liner`, `5-page site`, `Messy WhatsApp`, `Clear spec`) with `Cmd/Ctrl+Enter` submit, in-flight double-click locking, and inline validation under 10 trimmed characters (`400` short / `413` over `12,000` chars server-side).
- **2-Step Processing State:** Displays `Extract structured requirements` -> `Verify verbatim quotes & numbers in code` and renders nothing before deterministic verification completes.
- **Matte Graphite & Warm Paper SaaS UI:** Low-glare dark-first theme (`#151517` / `#1C1C1F`) paired with a warm paper light theme (`#EFECE6` / `#F8F6F2`), View Transitions optical crossfade (`ThemeToggle`), custom `24x24` document-with-tick SVG mark + `BETA` pill, and centered 5-step workflow pill (`1 Paste -> 5 Copy`).
- **Deterministic Quote Verification (`verify()` R1–R6):** Rejects empty/short quotes (R1), fabricated quotes (R2), number/date mismatches (R3), vague terms (R4 -> `Unclear`), unstated fields (R5 -> `"To be confirmed"`), and instruction-only prompt injections (R6). Context-aware field selection and certainty calibration run under prompt `1.2.2`, keeping conversational hedges in `vagueTerms` instead of false `Style / Clarity` cards.
- **Split-Screen Evidence Review & Bidirectional Highlighting:** Source text (`originalText` plus labeled `--- Client reply N ---` sections) on the left with `<mark>` quote highlights; grouped `Confirmed`, `Unclear`, and `Missing / To be confirmed` cards, `Deliverables`, `Questions` (with `Unclear` vs `Missing` reason badges), and `Reply` tabs on the right (`SplitReview`, `AuditList`, `BriefEditor`, `QuestionsPanel`).
- **Inline Editing & Copy-Ready Outputs:** Edit brief items or checklist rows inline (`Edited by user` badge stays distinct from verbatim quotes) and copy via **Copy for WhatsApp / Email** (plain numbered text) and **Copy Brief**.

### Round 3 Additions (Live on Main)
- **Client Reply Re-Analysis & Conflict Diffing (`Reply` tab, `ReplyDiffPanel`, `diffBrief()`):** Paste follow-up client replies (`Try T10 reply` / `Try conflicting reply` / `Try scope addition` presets built in) to transition `Missing -> Confirmed` or `Unclear -> Confirmed` strictly with verbatim **reply** quotes. Contradictions against `Confirmed` or `Edited by user` values open a per-item conflict chooser (`Keep current` / `Accept reply`) without silently overwriting user edits, and confirmed jobs surface a contextual prompt for 1-click mid-project scope additions. Repeated identical replies are handled idempotently without duplicating items or quotes.
- **Saved Client Job Workspace (`JobBar`, `JobStatusChip`, `briefready:jobs:v1`):** Browser-only `localStorage` multi-job workspace in a full-height ChatGPT-style collapsible left rail on desktop (and slide-over drawer on `<= 860px` mobile) with `+ New job`, inline double-click/pencil title renaming, inline status menu (`Draft` / `Awaiting reply` / `Confirmed`, colour + icon + text), inline delete confirmation, active `replyDiff` refresh recovery, and automatic migration from legacy `briefready:draft:v1`.
- **Sign-Off Exports, Out-of-Scope Verification & WhatsApp `.txt` Intake:**
  - **Markdown & Print/PDF Sign-Off (`lib/signoff.ts`, `SignOffPrint.tsx`):** `Download Markdown` (`.md`) and agency-grade `@media print` / **Print / Save as PDF** white-paper layout including verbatim quotes, `Edited by user` tags, deliverables checklist, `Out of scope` boundaries, page-break protection, and a `Client Sign-Off` block.
  - **WhatsApp `.txt` Upload (`lib/whatsapp.ts`):** Aligned `Upload .txt` button + 1-click `Sample .txt` preset stripping timestamps/names, falling back gracefully for plain untimestamped `.txt` files, rejecting empty/binary files, and windowing >12,000-character exports cleanly.
  - **Verified `Out of scope` Extraction (`lib/outOfScopeExtract.ts`, `OutOfScopeList.tsx`):** Surfacing exclusions like *"online ordering out of v1"* (collapses to a single-row strip when empty and expands to quote-backed cards when present).

---

## Tech Stack & 4-Step Pipeline

**Stack:** Next.js `16.5.3` (App Router, Turbopack) · React `19.3.1` · TypeScript `5.8` · Zod `^3.24.4` · `next/font/google` (`Inter` + `JetBrains Mono`) · Vercel · Custom CSS Design System (`app/globals.css`) · `tsx` (`node:test`) & Vitest `5.1.2`

```text
Raw Input / Reply / .txt (Browser)
  └─► 1. Structured JSON Extraction: POST /api/extract (prompt v1.2.2, context-aware by project type; Groq openai/gpt-oss-120b -> Gemini gemini-3.5-flash-lite -> Offline Heuristic)
        └─► 2. Schema Gate: Zod validation (lib/schema.ts, 1 bounded repair retry)
              └─► 3. Deterministic Verification: verify() rules R1-R6 + verifyOutOfScopeItems() / diffBrief() (lib/verification.ts — TypeScript code, never prompt-only)
                    └─► 4. UI Render & Persistence: Verified BriefItem[] / ReplyDiff / OutOfScopeItem[] -> browser localStorage (briefready:jobs:v1)
```

### Architecture Decision Log (D1–D5)

| ID | Decision | Alternative Rejected | Rationale |
|----|----------|----------------------|-----------|
| **D1** | Next.js App Router monolith (`app/api/extract`) | Separate backend service | Single Vercel deploy, shared [`lib/types.ts`](lib/types.ts), zero CORS/auth overhead |
| **D2** | Groq -> Gemini -> offline heuristic chain | Single LLM provider | Prevents judging-day API outage or rate-limit dead-ends |
| **D3** | Deterministic `verify()` & `diffBrief()` in TypeScript | Prompt-only self-verification | LLMs hallucinate quotes and numbers; code guarantees fail-closed truth |
| **D4** | Browser `localStorage` only (`briefready:jobs:v1`, no auth/DB) | User accounts + Postgres | Meets zero-login judge rule and avoids storing client text server-side |
| **D5** | Unverified claims downgrade to `"To be confirmed"` | Showing unverified claims with warnings | Prevents freelancers from anchoring on AI-invented scope |

---

## Local Setup (Cold Start)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/akash-taurus/BriefReady.git
cd BriefReady
npm install
```

### 2. Configure Environment (`.env.local`)

> **Zero-Key Cold Start:** You can clone the repository and run `npm install && npm run dev` **even without API keys**. When `GROQ_API_KEY` and `GEMINI_API_KEY` are omitted, `/api/extract` automatically falls back to the deterministic offline heuristic and still runs the full Zod + `verify()` quote-verification pipeline.

Copy `.env.example` to `.env.local` to enable live LLM extraction. All keys are **server-side only** (never prefixed with `NEXT_PUBLIC_` and never committed to Git).

| Variable | Required | Default / Purpose |
|----------|----------|-------------------|
| `GROQ_API_KEY` | Optional (Recommended) | Primary AI extraction provider (Groq) |
| `GEMINI_API_KEY` | Optional (Recommended) | Fallback AI extraction provider (Google Gemini) |
| `GROQ_MODEL` | Optional | Defaults to `openai/gpt-oss-120b` ([`lib/providers.ts`](lib/providers.ts)) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite` ([`lib/providers.ts`](lib/providers.ts)) |

*(Dev-only fault-injection flags `# FORCE_GROQ_FAIL=1` and `# FORCE_GEMINI_FAIL=1` in [`.env.example`](.env.example) are strictly ignored when `NODE_ENV === "production"`.)*

### 3. Run Locally & Verify

```bash
npm run dev          # Start local dev server (http://localhost:3000)
npm run typecheck    # TypeScript typecheck (tsc --noEmit)
npm test             # Node test suites (tsx --test tests/*.test.ts)
npm run test:vitest  # Vitest verification suites (vitest run __tests__)
npm run build        # Production build check (matches Vercel build)
```

---

## Testing Summary

| Check | Command / Target | Verified Result | Reference |
|-------|------------------|-----------------|-----------|
| **Node Unit & Round 3 Suite** | `npm test` (`tsx --test tests/*.test.ts`) | **118/118 passed** across **28 suites** (`0` failed) | `tests/*.test.ts` |
| **Vitest Verification Suite** | `npm run test:vitest` (`vitest run __tests__`) | **73/73 passed** across **2 files** (`30` + `43`) | `__tests__/*.ts` |
| **Typecheck & Production Build** | `npm run typecheck` + `npm run build` | **0 TypeScript errors**; clean Next.js `16.5.3` build | `tsconfig.json` |
| **Live Deployment QA (R2 & R3)** | https://briefready-sandy-eta.vercel.app | Live `T1`–`T14`, security scan (`0` leaked keys), `0` P0 blockers | [`docs/QA_TEST_LOG.md`](docs/QA_TEST_LOG.md) |

---

## Privacy, Security & Human Oversight

- **No login, no server database:** BriefReady requires no sign-in and stores nothing on any server.
- **Browser-only persistence:** Saved jobs (`briefready:jobs:v1`, migrating legacy `briefready:draft:v1`) and theme preference (`briefready:theme:v1`) stay strictly in your browser's `localStorage` with runtime schema validation on load (`lib/storage.ts`).
- **External AI transit:** When Groq or Gemini is active, pasted text is sent over HTTPS from the server route to the AI API for extraction. The composer reminds users: **`Local-only · Omit sensitive data`**.
- **Server-side keys only:** API credentials live strictly in server environment variables (`x-goog-api-key` header for Gemini; Bearer auth for Groq) and never appear in client HTML/JS bundles.
- **Nothing auto-sent:** BriefReady never sends WhatsApp messages or emails automatically; users review, resolve conflicts, edit, export, and copy text manually.
- **Explicit human edits:** Any field or deliverable modified by the user is tagged `"Edited by user"` and never overwritten silently by reply re-analysis.

---

## External Services & AI Disclosures

- **Frameworks & Libraries:** Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.8`, Zod `^3.24.4`, `next/font/google` (`Inter`, `JetBrains Mono`), `tsx` + Vitest `5.1.2`. Zero Tailwind/shadcn runtime dependencies in `app/globals.css`.
- **AI Models & APIs:** Groq (`openai/gpt-oss-120b` default, primary) and Google Gemini (`gemini-3.5-flash-lite` default, fallback), plus a deterministic offline heuristic extractor. Extraction prompt `v1.2.2` enforces untrusted-data fencing, project-type adaptation, hedge calibration, and out-of-scope support.
- **Hosting:** Vercel (`https://briefready-sandy-eta.vercel.app`).
- **AI Coding Tools:** AI coding assistants were used during development for scaffolding, UI redesign iterations, hardening, documentation, and test generation; all verification rules and QA results are validated against deterministic unit suites and live deployed API behaviour.

---

## Known Limitations

1. **Quote match ≠ semantic certainty:** A verbatim substring match proves the words exist in the source text, not that meaning is unambiguous — which is why `sourceQuote` is always displayed beside `Confirmed` items for human review.
2. **Offline heuristic is narrower than LLM extraction:** When both AI providers are unavailable, rule-based extraction has narrower coverage on nuanced phrasing (though it still passes through `verify()`).
3. **Single-device `localStorage`:** Saved jobs and briefs persist in the current browser only and do not sync across devices.
4. **External API transit:** Full LLM extraction requires outbound server-to-API connectivity and valid keys.
5. **Hinglish / code-mixed intake:** Remains planned on the near-term roadmap and is not shipped in this release.

---

## Product Roadmap & Future Development Plan

- **Near-Term (30 days):**
  - Hinglish / code-mixed normalization and extraction.
  - One-click WhatsApp share links.
  - Expanded `.txt` parser for email threads and Slack pastes.
- **Mid-Term (60–90 days):**
  - Optional cloud sync and shared workspaces for 2–10 person studios (keeping zero-login browser mode as default).
  - Reusable scoping templates by project type.
- **Long-Term:**
  - Post-kickoff scope-change tracking converted into billable change-order addendums.
  - Direct export to Notion, Linear, and invoicing tools.

---

## Team MakeNoMistakes

| Member | Role | Primary Ownership |
|--------|------|-------------------|
| **Akash Maheshwari** | Team Lead & Architecture | [`lib/types.ts`](lib/types.ts) contracts (`JobRecord`, `ReplyDiff`, `OutOfScopeItem`), architecture decisions, CI gate, Vercel deploy, final submission PDF |
| **Keshav Bhandari** | Frontend Lead | Page shell, split-screen review, brief editor, copy actions, Round 3 reply panel, job workspace, Markdown/print export, `.txt` upload, `localStorage` jobs |
| **Shikhar Gupta** | UI/UX & Interactive Features | [`design-system/`](design-system/README.md) tokens, badge & highlight specs, Round 3 reply/job/sign-off copy in [`design-system/07-round3-reply-jobs-signoff.md`](design-system/07-round3-reply-jobs-signoff.md) and [`lib/copy.ts`](lib/copy.ts) |
| **Sudhanshu Sharma** | Backend & AI Pipeline | [`app/api/extract/route.ts`](app/api/extract/route.ts), [`lib/prompts.ts`](lib/prompts.ts) (`1.2.2`), [`lib/providers.ts`](lib/providers.ts), [`lib/whatsapp.ts`](lib/whatsapp.ts), [`lib/outOfScopeExtract.ts`](lib/outOfScopeExtract.ts), fallback chain |
| **Mayank Kumar Chauhan** | Verification & Core Logic | [`lib/verification.ts`](lib/verification.ts) (`verify`, `diffBrief`, `applyConflictChoice`, `verifyOutOfScopeItems`, hedge filtering), [`lib/heuristic.ts`](lib/heuristic.ts), verification unit suites |
| **Adhiraj Thakur** | Frontend UI, Reliability & QA / Docs | UI redesign & Round 3 UI polish (`Upload .txt` alignment, `Sample .txt`, cleaned `Saved jobs` rail with inline rename/status & mobile drawer, 4th `Reply` tab + 1-click demo chips, collapsed empty `Out of scope`, reply dividers), agency-grade `@media print` & [`SignOffPrint`](components/SignOffPrint.tsx) layout, reliability hardening & bug fixes (double-click locks, same-reply idempotency, bad/binary/plain `.txt` guards, refresh recovery, `Unclear` vs `Missing` question badges, clearing stale reply questions, non-active job persistence, preserving edited missing values in Markdown export, isolating reply errors), plus T10–T14 fixtures, live QA ([`QA_TEST_LOG.md`](docs/QA_TEST_LOG.md), [`QA_FIXTURES.md`](docs/QA_FIXTURES.md)), [`README.md`](README.md), [`ROUND3_PDF_PATCH.md`](docs/ROUND3_PDF_PATCH.md), [`SUBMISSION_FORM_COPY.md`](docs/SUBMISSION_FORM_COPY.md), and roadmap *(while Keshav Bhandari owns Frontend Lead core Round 3 wiring)* |
