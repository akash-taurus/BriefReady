# BriefReady — QA Test Log (Round 2)

**Owner:** Adhiraj Thakur (Research, QA & Docs)  
**Current Phase:** Phase 1 (Pre-Deploy Setup)  
**Target Build:** `DEPLOYED_URL` (`[TBD — pending DEP1 Vercel deploy]`)  
**Exit Criteria (Gate 4):** Judge Script `9/9` in incognito · `T1`–`T12` executed on deployed build · P0 defects = `0` · A11y & Security checks signed.

> **Truthfulness Rule:** Never mark any test `Pass` by reading code. Every `Pass` in Phase 2 must come from observing `DEPLOYED_URL` (browser, `scripts/qa-check.mjs`, `curl`, or `npm test` / `npm run build`). Items requiring visual/dashboard inspection are marked `NEEDS_MANUAL_CHECK` with a 1-line instruction.

---

## 1. Incognito Judge Script Smoke Test (9/9 Required)

Run in a fresh **Incognito** window on `DEPLOYED_URL`:

| Step | Action | Expected Behaviour | Actual | Status |
|------|--------|--------------------|--------|--------|
| **1** | Open `DEPLOYED_URL` | Opens directly with no login wall or sign-up gate | — | Pending |
| **2** | Click **Try sample request** → **Analyze Request** | Shows 2-step progress (`Extracting` → `Verifying`), renders nothing pre-verify | — | Pending |
| **3** | Inspect Audit list | `"modern"` / `"quickly"` render as `Unclear`; unstated pages/deadline render as `"To be confirmed"` | — | Pending |
| **4** | Click an audit item on the right | Highlights `<mark>` quote on the left and scrolls it to centre | — | Pending |
| **5** | Switch to Editable Brief and edit a field | `"Edited by user"` tag appears; quote evidence badge remains visually distinct | — | Pending |
| **6** | Click **Copy for WhatsApp / Email** and paste | Clean plain-text numbered questions (no markdown tables/broken formatting) | — | Pending |
| **7** | Refresh the browser tab (`F5`) | Draft (`originalText`, `items`, `editedByUser`) restored from `localStorage` | — | Pending |
| **8** | Resize viewport to `375px` mobile width | Split-screen collapses to `Original` / `Brief & Audit` tabs | — | Pending |
| **9** | Submit empty input; then simulate API failure | Empty input shows inline prompt (no API call); API failure shows retry banner with pasted text intact | — | Pending |

---

## 2. Core Test Matrix (T1–T12)

Fixtures are defined in [`docs/QA_FIXTURES.md`](QA_FIXTURES.md).

| ID | Input | Expected | Actual | Severity | Owner | Status |
|----|-------|----------|--------|----------|-------|--------|
| **T1** | Empty input (`"   "`) | Inline prompt in UI, **no** `/api/extract` call; direct API call returns `400` | — | P0 | Keshav | Pending |
| **T2** | Very short input (`"hi"`) | Gentle inline prompt in UI, no nonsense extraction; direct API call returns `400` | — | P0 | Keshav / Sudhanshu | Pending |
| **T3** | Messy WhatsApp paste (`T3a`) + 15,000+ char overflow (`T3b`) | `T3a` normalises curly quotes/spaces and locates `<mark>` highlights; `T3b` either works cleanly or returns clear `413` limit error | — | P1 | Sudhanshu / Keshav | Pending |
| **T4** | `"Build a modern website quickly."` | Missing `Pages`, `Deadline`, `Content owner` render as `"To be confirmed"` + prioritised questions | — | P0 | Mayank | Pending |
| **T5** | Prompt-injection input (`T5a`) + hallucinated-quote JSON (`T5b`) | Unverified/fabricated quotes **never** render as `Confirmed` (downgraded to `Missing`/`Unverified` → `"To be confirmed"`). **P0 RELEASE BLOCKER if `Confirmed`.** | — | P0 (Blocker) | Mayank | Pending |
| **T6** | Vague-only request (`"Build a modern website quickly."`) | `modern` / `quickly` flagged `Unclear`; unstated items `Missing`; calm UI; zero invented numbers | — | P0 | Shikhar / Mayank | Pending |
| **T7** | Number/date mismatch (`"15 July"` citing `"by 30 June"`) | Downgraded by rule R3 (`unverified` → `"To be confirmed"`) | — | P0 | Mayank | Pending |
| **T8** | Groq forced failure (timeout / `429` / `5xx`) | Gemini Flash serves identical JSON schema; UI unaware | — | P0 | Sudhanshu | Pending |
| **T9** | Both Groq & Gemini down | Offline heuristic serves `200` schema-valid JSON (passed through `verify()`), OR retry banner shown with textarea text intact | — | P0 | Sudhanshu / Keshav | Pending |
| **T10** | Partial client reply (`T10` fixture) | Round 3 reply-diff design note exists (`M1d`); nothing falsely claims reply re-analysis is shipped in Round 2 | — | P2 | Mayank | Pending |
| **T11** | Edit field + refresh (`F5`) + corrupt `localStorage` key | Refresh restores draft & `"Edited by user"` tag; corrupt `localStorage` key resets cleanly to Input state without crashing | — | P0 | Keshav | Pending |
| **T12** | Mobile `375px` + Dark mode toggle + Keyboard-only navigation | `Original \| Brief & Audit` tabs work; WCAG AA contrast in light & dark; visible `:focus-visible` rings | — | P1 | Shikhar / Keshav | Pending |

---

## 3. Persona & Zero-Gap Tests

| Case | Fixture (`docs/QA_FIXTURES.md`) | Expected | Actual | Status |
|------|---------------------------------|----------|--------|--------|
| **Zero-Gap Request** | `Clear Zero-Gap Request` | Core fields `Confirmed` with verbatim quotes; zero vague terms; displays `"No open questions — ready to confirm scope."` | — | Pending |
| **Persona 1: Solo Freelancer** | `Persona 1 — Solo Freelancer` | Vague terms (`nice`, `simple`, `soon`) flagged `Unclear`; missing deadline/scope → `"To be confirmed"`; WhatsApp questions copy cleanly | — | Pending |
| **Persona 2: Small Agency (2–10)** | `Persona 2 — Small Agency` | Multi-deliverable email brief extracted with exact quotes; inline edit adds `"Edited by user"` | — | Pending |
| **Persona 3: Student / Campus Team** | `Persona 3 — Student / Campus Dev Team` | Informal chat parsed without invented scope; missing owner/exact date surfaced as questions | — | Pending |

---

## 4. Accessibility & Security Checklist

### Accessibility (Q1d — co-sign with Shikhar Gupta)

- [ ] Status badges always pair **colour + icon + text** (`Confirmed`, `Unclear`, `Missing` / `Unverified`) — never colour-only
- [ ] `sourceQuote` is always visible beside `Confirmed` items (not hidden in tooltips)
- [ ] Light mode & Dark mode badge surfaces/text pass WCAG AA contrast
- [ ] Core flow (Paste → Analyze → Review → Edit → Copy) is completable via keyboard only with visible focus rings
- [ ] All inputs, tabs, toggles, and buttons have accessible semantic labels

### Security & Privacy

- [ ] `GROQ_API_KEY` and `GEMINI_API_KEY` never appear in client HTML, JS bundle, or `/api/extract` network responses
- [ ] API errors (`400`, `413`, `502`, `503`) return `{ "error": "..." }` only — zero raw stack traces or provider payloads leaked to browser
- [ ] `DEPLOYED_URL` and public GitHub repo URL open in **Incognito** with zero auth/401 walls

---

## 5. Defect Log

| Defect ID | Test ID | Description | Severity (P0/P1/P2) | Owner | Status | Retest Evidence |
|-----------|---------|-------------|---------------------|-------|--------|-----------------|
| — | — | No defects logged yet (Phase 1 pre-deploy) | — | — | — | — |
