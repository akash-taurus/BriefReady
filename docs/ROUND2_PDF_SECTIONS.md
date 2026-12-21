# BriefReady — Round 2 PDF Sections (Paste-Ready for Akash & Shikhar)

**Owner:** Adhiraj Thakur (Research, QA, Docs & Frontend UI Redesign)  
**Target:** Akash Maheshwari & Shikhar Gupta (Final Round 2 Submission PDF)  
**Live App:** https://briefready-sandy-eta.vercel.app · **Repo:** https://github.com/akash-taurus/BriefReady  
**Truthfulness Gate:** Built-tense claims below reflect verified code, automated unit/build checks on `main` (`9b38297`), and live `POST /api/extract` testing on `https://briefready-sandy-eta.vercel.app` (21 Dec 2026). Round 3 items are explicitly marked planned and not shipped.

---

## §1 & §2 — Problem Evidence & Target Personas

### Cited Industry & Practitioner Evidence
| Evidence | Source |
|---|---|
| **57%** of agencies lose **$1k–$5k/month** to unbilled scope creep; **30%** lose **>$5k/month**; **78%** rarely charge for it | Ignition 2025 (273 agency leaders) |
| **52%** of projects experience scope creep (up from **43%**) | PMI Pulse 2018 benchmark |
| Clients say *"Want a website… no goal/audience/vision"* while freelancers accept vague briefs | r/Solopreneur (Feb 2026) |
| Scope creep starts **pre-kickoff** before formal agreements are written | r/freelancing (Mar 2026) |
| PM tools (Trello/Notion) go unused during intake because **clients stay on WhatsApp** | r/freelancing (Aug 2026) |
| Freelancers work **23 extra hours free** on a 20-hour job due to unclear scope | r/freelance (Nov 2025) |
| Generic LLMs **"confidently invent requirements"** when given vague prompts | r/startups (Feb 2026) |

### Tested Target Personas
1. **Solo Freelancers (WhatsApp / DM Intake):** Turn 1–3 sentence informal DMs into flagged vague terms (`Unclear`) and copy-ready WhatsApp clarification questions without PM tool overhead.
2. **Small Studios & Agencies (2–10 People):** Extract concrete deliverables and firm dates from forwarded client emails while catching missing budgets/copy ownership before $1k–$5k/month of unbilled scope creep starts.
3. **Student / Campus Dev Teams:** Convert casual group-chat event requests into structured, owner-assigned briefs without invented scope.

---

## Verified Round 2 Features (Built-Tense)

- **Public Single-Page SaaS App (No Login Wall):** Opens directly at https://briefready-sandy-eta.vercel.app with browser-only `localStorage` draft persistence and zero server account storage.
- **Matte Graphite & Warm Paper UI Redesign:** Features a low-glare dark-first canvas (`#151517` / `#1C1C1F`) paired with a warm paper light theme (`#EFECE6` / `#F8F6F2`), smooth View Transitions theme crossfade, custom `24x24` document-with-tick SVG logo + `BETA` badge, and a centered 5-step workflow pill (`1 Paste -> 2 Extract -> 3 Verify -> 4 Edit -> 5 Copy`).
- **Unified Command Composer & Input Guard:** Supports `Cmd/Ctrl+Enter` submission, live character counter (`0 / 12,000`), privacy notice (`Local-only · Omit sensitive data`), 4 quick sample presets (`Vague 1-liner`, `5-page site`, `Messy WhatsApp`, `Clear spec`), and inline validation for `< 10`-character inputs without calling `/api/extract`.
- **2-Step Processing State:** Displays `Extract structured requirements` -> `Verify verbatim quotes & numbers in code` and renders nothing until deterministic verification completes.
- **Deterministic Quote-Verification Engine (`verify()` R1–R6):** Rejects missing/short quotes (R1), fabricated quotes (R2), number/date mismatches (R3), vague wording (R4 -> `Unclear`), unstated fields (R5 -> `"To be confirmed"`), and instruction-only prompt injections (R6).
- **Context-Aware Project Classification & Certainty Calibration:** Adapts extracted/missing fields by project type (`website`, `app`, `branding`, `marketing`, `consultation`) under prompt `v1.2.1` and ensures tentative, approximate, or inferred claims stay `Unclear`.
- **Split-Screen Evidence Review & Copy Outputs:** Shows the original client message on the left with `<mark>` highlights alongside `Audit`, `Deliverables`, and `Questions` tabs on the right; supports inline editing (`Edited by user` badge kept separate from verbatim quotes), plain numbered **Copy for WhatsApp / Email**, **Copy Brief**, and responsive `375px` mobile tabs.
- **Triple-Resilient Extraction Pipeline:** Runs `Groq -> Gemini -> offline heuristic` through the same Zod schema gate and `verify()` engine.

---

## Changes vs. Plan (Honest Delta)

| # | Change Made | Rationale |
|---|---|---|
| 1 | Added an **offline deterministic heuristic** as a 3rd fallback after `Groq -> Gemini` | Guarantees the live demo never dead-ends on external API outages or rate limits |
| 2 | Upgraded the UI to a **Matte Graphite & Warm Paper SaaS design system** directly in `app/globals.css` (without adding Tailwind/shadcn runtime packages) | Eliminated visual glare and layout clutter with a unified composer, symmetrical 5-step header, custom SVG brand mark, and clean split-screen review while keeping the build dependency-light (Shikhar's original tokens remain preserved in `design-system/`) |
| 3 | Replaced a fixed template with **context-aware project-type fields & certainty calibration** | Prevents forcing `Pages`/`Hosting` onto branding/marketing briefs and prevents tentative mentions (e.g., `"maybe paid ads"`) from becoming `Confirmed` |
| 4 | Deferred **Round-Trip Client Reply Re-Analysis (Improvement #3)**, saved client job records, and brief exports to Round 3 (`docs/REPLY_DIFF_DESIGN.md`) | Kept the Round 2 paste -> verify -> review -> copy core rock-solid with `0` P0 defects |

---

## §9 — Technical Details, Privacy & Disclosures

- **Stack:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5.8`, Zod `^3.24.4`, `next/font/google` (`Inter`, `JetBrains Mono`), Vercel, `tsx` + Vitest `5.1.2`.
- **4-Step Pipeline:** `Raw Input -> Context-Aware Structured JSON Extraction (prompt v1.2.1; Groq openai/gpt-oss-120b primary -> Gemini gemini-3.5-flash-lite fallback -> offline heuristic) -> Zod Validation Gate (1 bounded repair retry) -> Deterministic Quote Verification (R1–R6) -> Verified UI Render`.
- **Architecture Decisions:** Next.js monolith (`D1`), multi-provider + offline heuristic (`D2`), deterministic verification in code not prompt (`D3`), browser-only `localStorage` without auth/DB (`D4`), fail-closed `"To be confirmed"` downgrade (`D5`).
- **Privacy & Security:** No user accounts, no server-side database, and no server storage of client text; `GROQ_API_KEY` and `GEMINI_API_KEY` stay strictly server-side (verified absent from client HTML/JS bundles); API errors return `{ "error": "..." }` JSON without stack traces; nothing is auto-sent to clients.
- **Responsible Design & AI Disclosure:** Built with Next.js, React, TypeScript, Zod, and Vercel; Groq (`openai/gpt-oss-120b`, primary) and Google Gemini (`gemini-3.5-flash-lite`, fallback) plus a deterministic offline heuristic. AI coding assistants were used during development for scaffolding, UI redesign iterations, documentation, and test generation; all verification logic and QA results are validated against deterministic tests and live deployed behaviour. Pasted text is processed externally when LLM extraction is active but never stored on our server (drafts live only in browser `localStorage`); API keys remain server-side; nothing is auto-sent; unverified claims never display as `Confirmed`; manual edits are marked `"Edited by user"`.

---

## §10 — Known Limitations & Future Prospects (Round 3 Roadmap)

### Known Limitations
- **Quote match ≠ semantic certainty:** A verbatim match proves the exact words appear in the client's paste, not that meaning is unambiguous — so `sourceQuote` is always displayed beside `Confirmed` items for human sign-off.
- **Offline heuristic recall:** Rule-based extraction catches common patterns and vague terms when external LLMs are unavailable, with narrower coverage than LLM extraction.
- **Single-browser persistence:** `localStorage` drafts stay on one device/browser and do not sync across devices.
- **External API transit:** Full LLM extraction requires outbound server-to-API connectivity and valid keys.

### Future Prospects *(Planned — Not Shipped in Round 2)*
- **Near-Term (Round 3):**
  1. **Round-trip client reply re-analysis diffing:** Paste a client's reply to flip answered items `Missing -> Confirmed` using verbatim reply quotes while surfacing conflicts instead of silently overwriting `Edited by user` edits (`docs/REPLY_DIFF_DESIGN.md`).
  2. **Saved client job records & statuses:** Multi-brief workspace tracking `Draft` / `Awaiting Client` / `Confirmed` jobs without client sign-in friction.
  3. **Sign-off exports & easier intake:** One-click PDF/Markdown brief exports, `.txt` WhatsApp chat-export upload, and Hinglish/code-mixed normalisation.
- **Longer-Term:** Optional cloud sync / team workspaces for small 2–10 person studios, plus post-kickoff scope-change diffing against the signed brief.

---

## §11 — Updated Team Contributions (Team MakeNoMistakes)

| Member | Role | Verified Contributions |
|---|---|---|
| **Akash Maheshwari** | Team Lead & Architecture | Shared contract (`lib/types.ts`), architecture decisions, CI workflow gate, Vercel deploy, Round 2 submission PDF |
| **Keshav Bhandari** | Frontend Lead | Page workflow architecture, split-screen review logic, `BriefEditor` & checklist, clipboard copy, `localStorage` persistence, mobile tab layout |
| **Shikhar Gupta** | UI/UX & Interactive Features | `design-system/` token & badge specs, highlight interaction spec, copy templates, accessibility sign-off specs |
| **Sudhanshu Sharma** | Backend & AI Pipeline | `POST /api/extract` route handler, `lib/prompts.ts` (v1.2.1), `lib/providers.ts` fallback chain, `lib/schema.ts` Zod bounds |
| **Mayank Kumar Chauhan** | Verification & Core Logic | `lib/normalize.ts`, `lib/verification.ts` (R1–R6 + certainty calibration), `lib/heuristic.ts`, `docs/REPLY_DIFF_DESIGN.md`, verification test suites |
| **Adhiraj Thakur** | Research, QA, Docs & Frontend UI Redesign | Matte Graphite & Warm Paper SaaS UI redesign (`app/globals.css`, `components/`, unified command composer, split-screen review polish, View Transitions theme toggle, custom document-tick SVG logo), plus `docs/QA_FIXTURES.md`, `docs/QA_TEST_LOG.md`, `README.md`, `docs/ROUND2_PDF_SECTIONS.md`, and live API/security QA (`scripts/qa-check.mjs`) |

---

## QA Evidence Summary (`main` @ `9b38297`, `https://briefready-sandy-eta.vercel.app`)

**Suites & Build:** `npm run typecheck` clean · `npm test` **62/62** passed · `npm run test:vitest` **30/30** passed · `npm run build` clean · **P0 Release Blockers: 0**

| Check / ID | Scope Verified | Result | Notes |
|---|---|---|---|
| **Live API & Security** | `GET /`, `7/7` JS chunks, `POST /api/extract` on `LIVE_URL` | **Pass** | Zero API key patterns leaked; malformed JSON returns `400 {error}` only; live LLM active (`1.47s–2.55s`) |
| **T1–T2 (Input Guards)** | Empty `"   "` & `"hi"` on `LIVE_URL/api/extract` | **Pass (API)** | Both return `400 {error}` (browser inline zero-call spot-check listed in manual checklist) |
| **T3 (Messy WhatsApp & 15k+ Overflow)** | `T3a` WhatsApp paste (`1832ms`) + `T3b` 15k+ chars | **Pass (API)** | `T3a`: `3 Confirmed`, `11 Unclear`, `3 Missing`; `T3b`: clean `413` |
| **T4 & T6 (Vague Request)** | `"Build a modern website quickly."` on `LIVE_URL` | **Pass** | `modern` & `quickly` `Unclear`, `9 Missing` (`"To be confirmed"`), `0` invented confirmed numbers |
| **T5 (Prompt Injection — P0 Gate)** | Live `T5a` + unit `T5b` | **Pass** | **0 injected claims (`10 pages`, `$5000`, `15 January`) `Confirmed`**; `Budget` `Unverified`, `Pages`/`Deadline` `Missing` |
| **T7 (Number/Date Mismatch)** | R3 cross-check in unit & Vitest suites | **Pass (unit)** | All `62` node tests + `30` Vitest tests green |
| **T8–T9 (Fallback Chain)** | Provider fallback & heuristic unit tests | **Pass (unit)** | Live Vercel env fault-injection & browser offline banner flagged for quick manual verification |
| **T10 (Round 3 Honesty Gate)** | `docs/REPLY_DIFF_DESIGN.md` & docs audit | **Pass** | Round 3 clearly labeled planned, not shipped |
| **T11–T12 (Persistence, Mobile, Themes)** | `lib/storage.ts` unit tests + pre-merge DOM/alignment | **Pass (unit)** | Live Incognito walkthrough, light/dark visual check, and 375px check queued in manual checklist |
| **3 Personas + Zero-Gap** | Live `POST /api/extract` across all 4 fixtures | **Pass** | All 3 personas + detailed spec parsed accurately with zero invented numbers |
