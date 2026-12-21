# BriefReady — Round 2 Submission Packet (copy-paste ready)

**Team:** MakeNoMistakes · CodeWarriors India 2026 · Manipal University, Jaipur
**Submitter:** Akash Maheshwari (team lead) · **Deadline:** Wed 23 Dec 2026, 10:00 AM IST

---

## Links

- **Working project:** https://briefready-sandy-eta.vercel.app
- **Source repository:** https://github.com/akash-taurus/BriefReady
- **Updated project PDF:** `docs/BriefReady-Round2-Submission.pdf` (in this repo)

## Completed features

- [x] Paste client request (WhatsApp/email/DM text) with built-in sample requests and sensitive-data notice; short/empty inputs are guarded inline without an API call
- [x] 2-step processing (Extracting → Verifying); nothing renders before deterministic verification completes
- [x] Split-screen Evidence Lens: original request with quote highlights beside a grouped audit (Confirmed / Unclear / Missing — To be confirmed)
- [x] Context-aware extraction by project type (website/app/branding/marketing/consultation) — type-relevant fields only, no fixed generic template
- [x] Quote-Verification Engine (R1–R6): every Confirmed item cites an exact verbatim quote; numbers/dates cross-checked; vague wording marked Unclear; instruction-only quotes stay Unverified; leftover vague terms become Unclear items; unstated fields become “To be confirmed”
- [x] Bidirectional highlighting (click item ⇄ highlight, keyboard accessible, duplicate quotes activate first, missing items pulse instead of mis-highlighting)
- [x] Editable brief + deliverables checklist; user edits tagged “Edited by user”, distinct from client quotes
- [x] Copy-ready outputs: separate **Copy for WhatsApp/Email** (plain numbered questions) and **Copy Brief** (full brief with evidence)
- [x] Triple-resilient extraction: Groq → Gemini Flash → offline deterministic heuristic (same schema, same verifier)
- [x] Zero-login single-page app: `localStorage` drafts, mobile tab layout, dark mode, design-system tokens (`design-system/`)
- [x] Live QA evidence recorded in `docs/QA_TEST_LOG.md` §6 (judge script observed on the deployed URL; unit suites 57 + 30 green)

## Technology & implementation details

- **Stack:** Next.js (App Router) + React + TypeScript on Vercel; Zod schema gate; Vitest + tsx test suites; UI styling from the `design-system/` tokens in `app/globals.css` (no Tailwind/shadcn runtime dependency in the shipped build).
- **Pipeline:** `Raw Input → Context-aware structured extraction (prompt v1.2.1; Groq openai/gpt-oss-120b primary, Gemini gemini-3.5-flash-lite fallback, offline heuristic last resort) → Zod validation (1 bounded repair retry) → Deterministic Quote Verification R1–R6 → Verified UI render`.
- **Verification (the core):** normalized verbatim substring matching (`originalText.includes(normalize(quote))`), empty/short-quote rejection, number/date cross-checks inside the quote, vague-lexicon flagging to Unclear, unstated fields fail-closed to “To be confirmed”. Quotes are always displayed beside Confirmed items for human review.
- **Data/privacy:** no accounts, no database; drafts only in browser `localStorage`; API keys server-side only; pasted text is sent to the AI provider from the server route when LLM extraction is active (UI warns users to omit sensitive data); nothing is auto-sent.
- **Frontend:** single-page split-screen workspace (Evidence Lens), Audit ⇄ Editable Brief views, checklist editor, prioritised client questions, copy actions, mobile tabs, dark mode.

## Changes made to the original plan

| # | Change | Why |
|---|---|---|
| 1 | Added an **offline deterministic heuristic** as a third extraction fallback (after Groq → Gemini) | Judging-day resilience: the demo flow can never dead-end on provider outage/quota |
| 2 | Replaced the fixed core-field template with **context-aware fields by project type** (shared detector in prompt, heuristic, and verifier policy) | Reviewer feedback: a business-website request must not be force-fit into generic Pages/Audience/Definition-of-done fields; only genuinely missing, type-relevant decisions are asked |
| 3 | Shipped UI styling via the **design-system tokens in `app/globals.css`** instead of adding Tailwind/shadcn dependencies | Faster, dependency-light build in the window; tokens are the same design system Shikhar specified (`design-system/`) |
| 4 | Reply re-analysis moved to a **documented Round 3 design** (`docs/REPLY_DIFF_DESIGN.md`) instead of a Round 2 feature | Protected the core paste → verify → review → copy flow and the deadline; design + acceptance criteria are locked |
| 5 | Verification engine integrated as Mayank's core (`verifyItems`) under Sudhanshu's route-facing `verify(ExtractionResult) → ExtractResponse` wrapper | Two independently built engines existed; composition kept the API contract and both test suites (57 node + 30 Vitest) |

## Three major improvements for Round 3

1. **Round-trip client reply re-analysis (diffing):** paste the client's reply; re-extraction + verification flips answered items Missing → Confirmed with quotes from the reply, surfaces contradictions instead of silently overwriting user edits, and shows a diff summary. Design + acceptance criteria: `docs/REPLY_DIFF_DESIGN.md`.
2. **Saved client job records:** move beyond a single browser draft to a multi-client workspace tracking brief status (draft → awaiting reply → confirmed) and mid-project scope additions, still zero-friction for clients (no client accounts).
3. **Client sign-off exports & easier intake:** one-click PDF/Markdown export of the approved brief (including explicit out-of-scope boundaries) for sign-off, plus `.txt` chat-export upload so WhatsApp/email histories can be ingested without clients changing tools; multilingual/code-mixed (e.g. Hinglish) normalisation and prompts as a stretch goal.

## Responsible design & AI disclosure

Built with Next.js, React, TypeScript, Zod, and Vercel; Groq (`openai/gpt-oss-120b`, primary — verified live in production logs) and Google Gemini (`gemini-3.5-flash-lite`, fallback configured in production env) plus a deterministic offline heuristic. AI coding assistants were used during development for scaffolding, documentation, and test generation; all verification logic and QA results are validated against deterministic tests and live deployed behaviour. Pasted text is processed externally when LLM extraction is active but never stored on our server (drafts live only in browser `localStorage`); API keys remain server-side; nothing is auto-sent; unverified claims never display as Confirmed; manual edits are marked “Edited by user”.

## Team

| Member | Role |
|---|---|
| Akash Maheshwari | Team Lead & Architecture |
| Keshav Bhandari | Frontend Lead |
| Shikhar Gupta | UI/UX & Interactive Features |
| Sudhanshu Sharma | Backend & AI Pipeline |
| Mayank Kumar Chauhan | Verification & Core Logic |
| Adhiraj Thakur | Research, QA & Docs |
