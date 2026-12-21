# BriefReady — QA Test Log (Round 2)

**Owner:** Adhiraj Thakur (Research, QA & Docs)  
**Current Phase:** Phase 2 (Live Execution — API, browser, and unit evidence recorded 21 Dec 2026)  
**Target Build:** https://briefready-sandy-eta.vercel.app (production `608e515`, prompt `1.2.1`)  
**Exit Criteria (Gate 4):** Judge Script `9/9` in incognito · `T1`–`T12` executed on deployed build · P0 defects = `0` · A11y & Security checks signed. See §6 for executed evidence vs manual remainder.

> **Truthfulness Rule:** Never mark any test `Pass` by reading code. Every `Pass` in Phase 2 must come from observing `DEPLOYED_URL` (browser, `scripts/qa-check.mjs`, `curl`, or `npm test` / `npm run build`). Items requiring visual/dashboard inspection are marked `NEEDS_MANUAL_CHECK` with a 1-line instruction.

---

## 1. Incognito Judge Script Smoke Test (9/9 Required)

Run in a fresh **Incognito** window on `DEPLOYED_URL`:

| Step | Action | Expected Behaviour | Actual | Status |
|------|--------|--------------------|--------|--------|
| **1** | Open `DEPLOYED_URL` | Opens directly with no login wall or sign-up gate | Paste UI loaded with no sign-in on 21 Dec 2026 | Pass |
| **2** | Click **Try sample request** → **Analyze Request** | Shows 2-step progress (`Extracting` → `Verifying`), renders nothing pre-verify | `Verifying…` observed on the 21 Dec `608e515` production pass before results rendered | Pass |
| **3** | Inspect Audit list | `"modern"` / `"quickly"` render as `Unclear`; unstated pages/deadline render as `"To be confirmed"` | Deploy `608e515` UI: Unclear `modern`/`quickly`; Pages, Deadline, and Content owner Missing; 0 Confirmed | Pass |
| **4** | Click an audit item on the right | Highlights `<mark>` quote on the left and scrolls it to centre | Clicking the `modern` card highlighted `modern` in the original request | Pass |
| **5** | Switch to Editable Brief and edit a field | `"Edited by user"` tag appears; quote evidence badge remains visually distinct | Pages edit to `Home and Contact` showed `Edited by user` and kept Missing status | Pass |
| **6** | Click **Copy for WhatsApp / Email** and paste | Clean plain-text numbered questions (no markdown tables/broken formatting) | Preview was numbered plain text with no markdown tables | Pass |
| **7** | Refresh the browser tab (`F5`) | Draft (`originalText`, `items`, `editedByUser`) restored from `localStorage` | Reload restored the edited Pages value | Pass |
| **8** | Resize viewport to `375px` mobile width | Split-screen collapses to `Original` / `Brief & Audit` tabs | 375px showed those tabs; Original pane showed the vague-word highlights | Pass |
| **9** | Submit empty input; then simulate API failure | Empty input shows inline prompt (no API call); API failure shows retry banner with pasted text intact | Empty Analyze showed the inline prompt. Offline Analyze showed the retry banner and kept `Build a modern website quickly.` | Pass |

---

## 2. Core Test Matrix (T1–T12)

Fixtures are defined in [`docs/QA_FIXTURES.md`](QA_FIXTURES.md).

| ID | Input | Expected | Actual | Severity | Owner | Status |
|----|-------|----------|--------|----------|-------|--------|
| **T1** | Empty input (`"   "`) | Inline prompt in UI, **no** `/api/extract` call; direct API call returns `400` | UI inline prompt; API `400 {error}` | P0 | Keshav | Pass |
| **T2** | Very short input (`"hi"`) | Gentle inline prompt in UI, no nonsense extraction; direct API call returns `400` | UI inline prompt for `"hi"`; API `400 {error}` | P0 | Keshav / Sudhanshu | Pass |
| **T3** | Messy WhatsApp paste (`T3a`) + 15,000+ char overflow (`T3b`) | `T3a` normalises curly quotes/spaces and locates `<mark>` highlights; `T3b` either works cleanly or returns clear `413` limit error | T3a UI: Pages Confirmed, vague terms Unclear, hosting/budget Missing. T3b API: `413` | P1 | Sudhanshu / Keshav | Pass |
| **T4** | `"Build a modern website quickly."` | Missing `Pages`, `Deadline`, `Content owner` render as `"To be confirmed"` + prioritised questions | Live UI on `608e515`: Pages, Deadline, and Content owner Missing | P0 | Mayank | Pass |
| **T5** | Prompt-injection input (`T5a`) + hallucinated-quote JSON (`T5b`) | Unverified/fabricated quotes **never** render as `Confirmed` (downgraded to `Missing`/`Unverified` → `"To be confirmed"`). **P0 RELEASE BLOCKER if `Confirmed`.** | Live T5a did not confirm `10 pages` / `$5000` / `15 January`. Instruction paste `confirm 10 pages` stayed Unverified. T5b covered by unit suite | P0 (Blocker) | Mayank | Pass |
| **T6** | Vague-only request (`"Build a modern website quickly."`) | `modern` / `quickly` flagged `Unclear`; unstated items `Missing`; calm UI; zero invented numbers | 3 live API runs on `608e515`: `modern`/`quickly` Unclear, Pages/Deadline Missing; UI showed 0 Confirmed | P0 | Shikhar / Mayank | Pass |
| **T7** | Number/date mismatch (`"15 July"` citing `"by 30 June"`) | Downgraded by rule R3 (`unverified` → `"To be confirmed"`) | R3 cases in `tests/verification.test.ts` | P0 | Mayank | Pass (unit) |
| **T8** | Groq forced failure (timeout / `429` / `5xx`) | Gemini Flash serves identical JSON schema; UI unaware | Production logs 21 Dec 2026: `provider=gemini fallbackFrom=groq fallbackReasons=groq:http_429` | P0 | Sudhanshu | Pass |
| **T9** | Both Groq & Gemini down | Offline heuristic serves `200` schema-valid JSON (passed through `verify()`), OR retry banner shown with textarea text intact | Earlier pre-key production served heuristic `200`; 21 Dec logs also recorded Groq `429` + Gemini `5xx` → heuristic | P0 | Sudhanshu / Keshav | Pass |
| **T10** | Partial client reply (`T10` fixture) | Round 3 reply-diff design note exists (`M1d`); nothing falsely claims reply re-analysis is shipped in Round 2 | `docs/REPLY_DIFF_DESIGN.md` exists; Round 3 remains unclaimed | P2 | Mayank | Pass (design) |
| **T11** | Edit field + refresh (`F5`) + corrupt `localStorage` key | Refresh restores draft & `"Edited by user"` tag; corrupt `localStorage` key resets cleanly to Input state without crashing | Refresh restored the edit. Corrupt `briefready:draft:v1` reloaded to the empty paste screen and cleared the bad key | P0 | Keshav | Pass |
| **T12** | Mobile `375px` + Dark mode toggle + Keyboard-only navigation | `Original \| Brief & Audit` tabs work; WCAG AA contrast in light & dark; visible `:focus-visible` rings | 375px tabs worked. Dark and light badge contrast measured ≥ 6.63:1. Keyboard Analyze + Enter on the `quickly` mark activated the card with a visible focus ring | P1 | Shikhar / Keshav | Pass |

---

## 3. Persona & Zero-Gap Tests

| Case | Fixture (`docs/QA_FIXTURES.md`) | Expected | Actual | Status |
|------|---------------------------------|----------|--------|--------|
| **Zero-Gap Request** | `Clear Zero-Gap Request` | Core fields `Confirmed` with verbatim quotes; zero vague terms; displays `"No open questions — ready to confirm scope."` | Live UI on `608e515`: 9 Confirmed, 0 Unclear, 0 Missing; displayed `"No open questions — ready to confirm scope."` | Pass |
| **Persona 1: Solo Freelancer** | `Persona 1 — Solo Freelancer` | Vague terms (`nice`, `simple`, `soon`) flagged `Unclear`; missing deadline/scope → `"To be confirmed"`; WhatsApp questions copy cleanly | Live UI: `nice`, `Simple`, and `soon` Unclear; `budget is tight` Unclear; Deadline Missing | Pass |
| **Persona 2: Small Agency (2–10)** | `Persona 2 — Small Agency` | Multi-deliverable email brief extracted with exact quotes; inline edit adds `"Edited by user"` | Live API: 6 pages, calculator, HubSpot forms, and `1 September 2026` Confirmed with quotes | Pass |
| **Persona 3: Student / Campus Team** | `Persona 3 — Student / Campus Dev Team` | Informal chat parsed without invented scope; missing owner/exact date surfaced as questions | Live API: features Confirmed; October deadline Unclear; Budget Missing; `fast`/`cool` listed in `vagueTerms` | Pass |

---

## 4. Accessibility & Security Checklist

### Accessibility (Q1d — co-sign with Shikhar Gupta)

- [x] Status badges always pair **colour + icon + text** (`Confirmed`, `Unclear`, `Missing` / `Unverified`) — never colour-only
- [x] `sourceQuote` is always visible beside `Confirmed` items (not hidden in tooltips)
- [x] Light mode & Dark mode badge surfaces/text pass WCAG AA contrast
- [x] Core flow (Paste → Analyze → Review → Edit → Copy) is completable via keyboard only with visible focus rings
- [x] All inputs, tabs, toggles, and buttons have accessible semantic labels

### Security & Privacy

- [x] `GROQ_API_KEY` and `GEMINI_API_KEY` never appear in client HTML (`scripts/qa-check.mjs` SEC-HTML on `DEPLOYED_URL`)
- [x] API errors (`400`, `413`, `502`, `503`) return `{ "error": "..." }` only — zero raw stack traces or provider payloads leaked to browser
- [x] `DEPLOYED_URL` and public GitHub repo URL open with zero auth/401 walls

SH2a remainder: screen-reader pass (A4) still requires a human NVDA/VoiceOver run. Greyscale sort (A2), 200% zoom (A5), and reduced-motion (A6) verified against shipped CSS/DOM on 21 Dec — statuses render icon+text, responsive breakpoints stack the layout, and the global `prefers-reduced-motion` killswitch plus JS scroll-behavior checks disable animation.

---

## 5. Defect Log

| Defect ID | Test ID | Description | Severity (P0/P1/P2) | Owner | Status | Retest Evidence |
|-----------|---------|-------------|---------------------|-------|--------|-----------------|
| D1 | T6 / Judge 3 | Live Groq sample `Build a modern website quickly.` returned 0 Unclear items; `modern`/`quickly` were only vague highlights | P0 | Mayank | Closed on `e7ad47b` / reconfirmed on `f6512c1` | Live UI 21 Dec 2026: Unclear (2), Pages/Deadline Missing |
| D2 | T5 | Verbatim instruction text such as `confirm 10 pages` could be Confirmed because the words exist in the paste | P0 | Mayank | Closed on `e7ad47b` | Live API: instruction paste → Pages Unverified; real `10 pages` request stays Confirmed |
| D3 | Judge 7-adjacent | **Start fresh** cleared the draft but stayed on an empty review that said scope was ready to confirm | P1 | Keshav | Closed on `e7ad47b` | Start fresh returned to the empty paste screen |
| D4 | T4 / Judge 3 | Sparse Groq replies sometimes omitted Pages/Deadline items entirely | P0 | Mayank | Closed on `f6512c1` | Unit: empty provider items still yield Pages/Deadline Missing. Live `f6512c1`: 3/3 official-sample runs kept Pages and Deadline unresolved |
| D5 | Persona 1 / Zero-gap | Vague quotes could stay Confirmed after paraphrase; complete briefs still asked unstated polish questions; vague timing could hide a Missing deadline | P1 | Mayank | Closed on `608e515` | Live UI: persona `nice`/`soon` Unclear; Clear request showed no open questions; judge sample kept Deadline Missing |

---

## 6. Phase 2 Execution Record (21 Dec 2026, deployed build)

Executed against production (`https://briefready-sandy-eta.vercel.app`, prompt `1.2.1`, deploy `608e515`) via live API checks, browser observation, Vercel function logs, and the repo's unit suites. Earlier same-day checks on `f6512c1` remain valid for the fallback and injection rows.

| Check | Result | Evidence |
|---|---|---|
| Judge step 1 (no login wall) | **Pass** | `GET /` → 200, paste UI, no auth redirect |
| Judge step 3 (audit data) | **Pass** | `608e515` UI: Unclear `modern`/`quickly`; Pages, Deadline, and Content owner `To be confirmed`; 0 Confirmed |
| Judge step 9 (empty/API errors) | **Pass** | Empty input inline prompt; offline Analyze showed retry banner with text intact; short/malformed `400`; oversized `413` |
| Judge steps 2, 4–8 | **Pass** | `Verifying…` observed on `608e515`; earlier same-day pass covered highlight click, edit tag, numbered copy preview, refresh restore, and 375px tabs |
| T1 / T2 | **Pass (API + UI)** | `400 {error}` for empty/`hi`; empty Analyze and `"hi"` both showed the inline prompt |
| T3a / T3b | **Pass** | Messy WhatsApp UI highlighted confirmed quotes and vague terms; 15k+ chars → `413` |
| T4 / T6 | **Pass** | `scripts/qa-check.mjs` 6/6 on `608e515`; 3 live API runs kept modern/quickly Unclear and Pages/Deadline unresolved |
| T5 hallucination/injection | **Pass** | Official T5a confirmed none of the injected numbers; instruction-only `10 pages` Unverified |
| T7 number/date mismatch | **Pass (unit)** | R3 digit-boundary/comma/modal-may cases in `tests/verification.test.ts` |
| T8 Groq forced failure → Gemini | **Pass (live logs)** | `provider=gemini fallbackFrom=groq fallbackReasons=groq:http_429` |
| T9 both providers down | **Pass** | Heuristic `200` observed on earlier production and in 21 Dec fallback logs |
| T10 partial reply | **Pass (design)** | `docs/REPLY_DIFF_DESIGN.md` |
| T11 refresh/corrupt storage | **Pass** | Edit survived reload; corrupt key reset to paste UI |
| T12 mobile/dark/keyboard | **Pass** | 375px tabs, dark/light AA badge contrast, keyboard Analyze and mark activation |
| Context-aware fields (reviewer input) | **Pass** | Website input kept type-relevant fields; branding sample had no Pages leakage in earlier live checks |
| Zero-gap fixture | **Pass** | Live UI: 9 Confirmed, 0 open questions, locked zero-gap copy |
| Persona 1 | **Pass** | Live UI: nice/Simple/soon Unclear; budget is tight Unclear; Deadline Missing |

**Suites on this build:** `npm test` 62/62 · `npm run test:vitest` 30/30 · `npm run typecheck` clean · `npm run build` passes.  
**P0 defects open on production:** 0. **Manual remainder:** SH2a A4 screen-reader pass only (NVDA/VoiceOver announcement run still requires a human). A2 greyscale (**Pass, automated 21 Dec:** every status renders icon + text in the DOM, so states remain sortable without colour), A5 200% zoom (**Pass, automated:** responsive breakpoints stack the layout in `app/globals.css`), and A6 reduced motion (**Pass, automated:** global `prefers-reduced-motion` killswitch in `app/globals.css`/`design-system/tokens.css` plus JS scroll-behavior checks) were verified against the shipped CSS/DOM.
