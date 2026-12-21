# BriefReady — QA Test Log (Round 2)

**Owner:** Adhiraj Thakur (Research, QA & Docs)  
**Current Phase:** Phase 2 (Live Execution — API/unit evidence recorded 21 Dec 2026; browser-interaction steps remain `NEEDS_MANUAL_CHECK`)  
**Target Build:** https://briefready-sandy-eta.vercel.app (production, prompt `1.2.1`)  
**Exit Criteria (Gate 4):** Judge Script `9/9` in incognito · `T1`–`T12` executed on deployed build · P0 defects = `0` · A11y & Security checks signed. See §6 for executed evidence vs manual remainder.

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
| D1 | T6 / Judge 3 | Live Groq sample `Build a modern website quickly.` returned 0 Unclear items; `modern`/`quickly` were only vague highlights | P0 | Mayank | Open on production; fix in local `verify()` pending deploy | Live API 21 Dec 2026: `confirmed=0 unclear=0 missing=9`. Unit: leftover vague terms promoted to Unclear |
| D2 | T5 | Verbatim instruction text such as `confirm 10 pages` could be Confirmed because the words exist in the paste | P0 | Mayank | Open on production; R6 in local `verify()` pending deploy | Unit: instruction-only `10 pages` → Unverified; real `We need 10 pages` stays Confirmed |
| D3 | Judge 7-adjacent | **Start fresh** cleared the draft but stayed on an empty review that said scope was ready to confirm | P1 | Keshav | Fixed locally pending deploy | `handleClear` now returns to the paste screen |

---

## 6. Phase 2 Execution Record (21 Dec 2026, deployed build)

Executed against production (`https://briefready-sandy-eta.vercel.app`, prompt `1.2.1`) via live API checks, Vercel function logs, and the repo's unit suites. Browser-only interactions are **not** claimed pass without observation (truthfulness rule above). Local `verify()` fixes for D1–D3 are in this working tree and are **not** claimed live until redeployed.

| Check | Result | Evidence |
|---|---|---|
| Judge step 1 (no login wall) | **Pass** | `GET /` → 200, app HTML served with no auth redirect |
| Judge step 3 (audit data) | **Fail (live API)** | 21 Dec 2026 production Groq run of `Build a modern website quickly.`: `modern`/`quickly` in `vagueTerms` only; audit `0 Unclear`, `9 Missing`. See D1 |
| Judge step 9 (empty/API errors) | **Pass (API part)** | Short input → `400 {error}`; malformed JSON → `400`; oversized → `413 {error}` |
| Judge steps 2, 4–8 (2-step UI, highlight click, edit tag, copy paste, refresh restore, 375px tabs) | Observed on production except step 3 | Browser pass 21 Dec 2026: sample analyze rendered; Pages card located `5-page site`; edit tag appeared; copy preview was numbered plain text; refresh restored the edited draft; 375px showed Original / Brief & Audit tabs. Step 3 still failed on the official sample |
| T1 / T2 | **Pass (API + UI)** | `400 {error}` for `"hi"`; empty and `hi` showed the locked inline prompt in the browser |
| T3b oversized | **Pass** | 12,001+ chars → `413 {error}` only |
| T4 / T6 | **Fail (live API)** | Same official sample: Pages/Deadline Missing is correct, but `modern`/`quickly` did not render as Unclear items. Local unit test now covers the omitted-item case. See D1 |
| T5 hallucination/injection | **Partial** | Official T5a did not confirm `10 pages` / `$5000` / `15 January` across 3 live runs. A shorter instruction paste once Confirmed `10 pages` because the words were verbatim. Local R6 covers that case. See D2 |
| T7 number/date mismatch | **Pass (unit)** | R3 digit-boundary/comma/modal-may cases in `tests/verification.test.ts` |
| T8 Groq forced failure → Gemini | **Pass (live logs)** | Production logs 21 Dec 2026: `provider=gemini fallbackFrom=groq fallbackReasons=groq:http_429`. Forced `FORCE_GROQ_FAIL` remains inert in production by design |
| T9 both providers down | **Pass** | Pre-key production deployment served heuristic `200` (verified live); forced-fail heuristic cases in `tests/backend.test.ts` |
| T10 partial reply | **Pass (design)** | Round 3 design note: `docs/REPLY_DIFF_DESIGN.md` (not shipped in Round 2, correctly unclaimed) |
| T11 refresh/corrupt storage | `NEEDS_MANUAL_CHECK` | Storage shape-validation covered by unit tests; browser refresh/corrupt-key run pending |
| T12 mobile/dark/keyboard | `NEEDS_MANUAL_CHECK` | Specimen + code implement tabs/dark/focus-visible; deployed-browser pass pending with SH2a |
| Context-aware fields (reviewer input) | **Pass** | Website input: Purpose/Assets/Content status/Mobile/Budget/Deadline extracted; missing only Pages + Hosting; no generic Target audience. Branding sample: no Pages leakage |
| Zero-gap fixture | **Pass with note** | Core fields Confirmed (6–8 items across runs), vague empty; LLM may additionally ask Budget/Design style (both genuinely unstated in the fixture) — documented variance, not a defect |

**Suites on this working tree:** `npm test` 55/55 · `npm run test:vitest` 30/30 · `npm run typecheck` clean · `npm run build` passes.
**P0 defects open on production:** 2 (D1, D2) until the local verifier fix is deployed and retested on `DEPLOYED_URL`. **Manual remainder:** T11 corrupt-storage browser run, T12 keyboard, SH2a A1–A6, and a post-deploy retest of Judge step 3 / T4 / T6.
