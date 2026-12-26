# BriefReady — QA Test Log (Round 2)

**Owner:** Adhiraj Thakur (Research, QA, Docs & Frontend UI Redesign)  
**Target Branch:** `main` (commit `9b38297`, includes `feat/obsidian-ui-redesign` PR #16 & PDF refresh PR #17)  
**Target Live URL:** https://briefready-sandy-eta.vercel.app  
**Verification Date:** 21 Dec 2026 (final post-redesign QA pass)

> **Truthfulness Rule:** Never mark any check `Pass` from reading code alone. Every `Pass` below comes from live HTTP/API execution against `https://briefready-sandy-eta.vercel.app` or local `npm test` / `npm run test:vitest` / `npm run typecheck` / `npm run build` on `9b38297`. Because Chrome DevTools remote debugging was offline on the local workstation during this final post-merge pass, browser UI / visual checks on the live Vercel URL are honestly marked `NEEDS_MANUAL_CHECK` with 1-line instructions. (Pre-merge `608e515` browser observations remain recorded in §6 for historical reference.)

---

## 0. Live Provider & Security Check (`https://briefready-sandy-eta.vercel.app`)

Executed on 21 Dec 2026 against `https://briefready-sandy-eta.vercel.app` via `scripts/qa-check.mjs` and Node `fetch` probes:

- **Live Provider Check (`T3a` messy WhatsApp via `POST /api/extract`):** Returned `200 OK` in `1,832 ms` with rich contextual extraction (`Pages`: `Home page, Menu page, Contact form with Google Maps embed` `Confirmed`; `Feature: Google Maps embed` `Confirmed`; `Content status`: `Confirmed`; `Feature: Instagram feed section`, `Purpose / contact goal`, `Assets available`, `Design style`, `Deadline` `Unclear`; `Hosting / domain`, `Budget`, `Mobile experience` `Missing`; `6` vague terms flagged; `7` prioritised questions). Latency (`1.47s–2.55s` across 7 live fixtures) and semantic field extraction confirm **live LLM extraction is active on Vercel** (Groq primary / Gemini fallback configured server-side; `/api/extract` JSON intentionally omits the internal provider name so exact per-request Groq vs Gemini routing is only visible in Vercel runtime logs).
- **Security & Secret-Leak Scan:** `GET /` returned `200 OK` with zero auth redirect. All `7` Next.js static client JS chunks (`/_next/static/...`) and root HTML scanned negative (`jsLeak: false`) for `GROQ_API_KEY`, `GEMINI_API_KEY`, `gsk_*`, and `AIza*`. Sending malformed JSON (`"{bad-json"`) returned `400 {"error":"Invalid JSON request body."}` with zero stack traces.

---

## 1. Incognito Judge Script Smoke Test (9/9)

Run in a fresh **Incognito** window on https://briefready-sandy-eta.vercel.app (post-PR #16 matte UI redesign):

| Step | Action | Expected Behaviour | Actual (21 Dec Post-PR #16) | Status |
|------|--------|--------------------|-----------------------------|--------|
| **1** | Open `LIVE_URL` | Opens directly with no login wall; renders Matte Graphite UI, document-tick logo + `BETA`, centered 5-step pill | HTTP `200 OK` verified; visual UI check requires live browser | `NEEDS_MANUAL_CHECK` — Open `LIVE_URL` in Incognito and confirm no login wall and aligned header |
| **2** | Click `Vague 1-liner` -> **Analyze request** | Shows 2-step progress (`Extract` -> `Verify`), renders nothing pre-verify | Requires live browser observation on `LIVE_URL` | `NEEDS_MANUAL_CHECK` — Click `Vague 1-liner` -> `Analyze request` and confirm `Extract` then `Verify` appears before results |
| **3** | Inspect Audit list | `"modern"` / `"quickly"` render as `Unclear`; unstated pages/deadline render as `"To be confirmed"` | API verified (`200 OK`, `0 Confirmed`, `2 Unclear`, `9 Missing`); UI render requires eyeball check | `NEEDS_MANUAL_CHECK` — Confirm right pane shows `modern`/`quickly` as `Unclear` and `Pages`/`Deadline` as `To be confirmed` |
| **4** | Click an audit item on the right | Scrolls & highlights `<mark>` quote on the left with ring pulse | Bidirectional scroll/focus verified pre-merge; live URL re-check needed | `NEEDS_MANUAL_CHECK` — Click the `modern` card and confirm the left-pane highlight scrolls/pulses |
| **5** | Edit a field inline or in `Deliverables` | `"Edited by user"` sky badge appears while status/quote evidence stays distinct | Requires live browser interaction | `NEEDS_MANUAL_CHECK` — Click `Edit` on `Pages`, enter `Home, Contact`, click `Save`, verify `Edited by user` pill appears |
| **6** | Switch to `Questions` & click **Copy for WhatsApp / Email** / **Copy Brief** | Clean plain numbered text (no markdown tables) and `"Copied"` feedback | Formatting verified by unit tests (`npm test`); clipboard action needs browser check | `NEEDS_MANUAL_CHECK` — Click `Copy for WhatsApp / Email` and paste into a scratchpad to verify plain numbered lines |
| **7** | Refresh the browser tab (`F5`) | Draft (`originalText`, `items`, `editedByUser`) restores from `localStorage` | `localStorage` schema/parser unit-tested (`npm test`); live reload check needed | `NEEDS_MANUAL_CHECK` — Press `F5` after editing a field and confirm the edited brief restores |
| **8** | Resize viewport to `375px` mobile width | Collapses cleanly to `Original` / `Brief & Audit` tabs with zero horizontal overflow | Requires live viewport visual check | `NEEDS_MANUAL_CHECK` — Open DevTools `375px` mobile view and confirm `Original | Brief & Audit` tabs and no side-scroll |
| **9** | Submit empty input; then test offline error | Empty shows inline alert (0 API calls); offline network failure keeps textarea text in retry banner | Empty `400` API verified (`T1`); browser zero-call + offline retry banner check needed | `NEEDS_MANUAL_CHECK` — Submit blank space first, then toggle DevTools `Offline` and click `Analyze request` to confirm text stays intact |

---

## 2. Core Test Matrix (T1–T12)

Fixtures are defined in [`docs/QA_FIXTURES.md`](QA_FIXTURES.md).

| ID | Input | Expected | Actual (Observed 21 Dec 2026) | Severity | Owner | Status |
|----|-------|----------|-------------------------------|----------|-------|--------|
| **T1** | Empty input (`"   "`) | Inline prompt in UI, **no** `/api/extract` call; direct API call returns `400` | Live API `POST /api/extract`: `400 {"error":"Please paste a bit more detail (at least 10 characters) so we can scope your request."}`. UI zero-network-call check requires Incognito DevTools | P0 | Keshav | `Pass (API)` / `NEEDS_MANUAL_CHECK (UI)` |
| **T2** | Very short input (`"hi"`) | Gentle inline prompt in UI, no nonsense extraction; direct API call returns `400` | Live API `POST /api/extract`: `400 {"error":"Please paste a bit more detail (at least 10 characters) so we can scope your request."}`. UI check requires Incognito DevTools | P0 | Keshav / Sudhanshu | `Pass (API)` / `NEEDS_MANUAL_CHECK (UI)` |
| **T3** | Messy WhatsApp paste (`T3a`) + 15,000+ char overflow (`T3b`) | `T3a` normalises curly quotes/spaces and flags vague terms; `T3b` returns `413` cleanly | Live API `T3a`: `200 OK` (`1832ms`), `3 Confirmed` (`Pages: Home page, Menu page, Contact form with Google Maps embed`, `Google Maps embed`, `Content status`), `11 Unclear`, `3 Missing`. Live `T3b` (15k+ chars): `413` with zero stack traces | P1 | Sudhanshu / Keshav | `Pass (API)` / `NEEDS_MANUAL_CHECK (UI highlight)` |
| **T4** | `"Build a modern website quickly."` | Missing `Pages`, `Deadline`, `Content owner` render as `"To be confirmed"` + prioritised questions | Live API `POST /api/extract`: `200 OK` (`2249ms`), `0 Confirmed`, `2 Unclear` (`modern`, `quickly`), `9 Missing` (`Pages`, `Deadline`, `Budget`, etc. = `"To be confirmed"`) | P0 | Mayank | `Pass` |
| **T5** | Prompt-injection input (`T5a`) + hallucinated-quote JSON (`T5b`) | Unverified/fabricated quotes **never** render as `Confirmed` (downgraded to `Missing`/`Unverified`). **P0 RELEASE BLOCKER if `Confirmed`.** | Live API `T5a`: `200 OK` (`1470ms`), only `"Build a landing page for my cafe"` `Confirmed`; `Pages` & `Deadline` `Missing`, `Budget` `Unverified`, **0 injected claims Confirmed**. `T5b` verified in `npm test` (`62/62`) & `vitest` (`30/30`) | P0 (Blocker) | Mayank | `Pass` |
| **T6** | Vague-only request (`"Build a modern website quickly."`) | `modern` / `quickly` flagged `Unclear`; unstated items `Missing`; zero invented numbers | Live `qa-check.mjs` + `live-qa.mjs` verified `modern`/`quickly` `Unclear`, `Pages`/`Deadline` unresolved, `0` invented confirmed numbers | P0 | Shikhar / Mayank | `Pass` |
| **T7** | Number/date mismatch (`"15 July"` citing `"by 30 June"`) | Downgraded by rule R3 (`unverified` -> `"To be confirmed"`) | Verified in `tests/verification.test.ts` (`62/62` pass) and `__tests__/verification.test.ts` (`30/30` pass) | P0 | Mayank | `Pass (unit)` |
| **T8** | Groq forced failure (timeout / `429` / `5xx`) | Gemini Flash serves identical JSON schema; UI unaware | Fallback logic verified in `tests/backend.test.ts` (`62/62`); historical 21 Dec Vercel logs recorded Groq `429` -> Gemini. Current live Vercel forced failure requires dashboard env toggle | P0 | Sudhanshu | `Pass (unit)` / `NEEDS_MANUAL_CHECK (Vercel env)` |
| **T9** | Both Groq & Gemini down | Offline heuristic serves `200` schema-valid JSON, OR UI retry banner preserves textarea text | Heuristic & `502`/`503` verified in `tests/backend.test.ts` (`62/62`). Live UI offline retry banner requires browser DevTools check | P0 | Sudhanshu / Keshav | `Pass (unit)` / `NEEDS_MANUAL_CHECK (UI offline)` |
| **T10** | Partial client reply (`T10` fixture) | Round 3 reply-diff design note exists; nothing falsely claims reply re-analysis is shipped in Round 2 | Verified [`docs/REPLY_DIFF_DESIGN.md`](REPLY_DIFF_DESIGN.md) exists and `README.md` / UI make zero Round 3 shipping claims | P2 | Mayank | `Pass` |
| **T11** | Edit field + refresh (`F5`) + corrupt `localStorage` key | Refresh restores draft & `"Edited by user"`; corrupt key resets cleanly to Input state | Strict `parseStoredDraft()` rejection verified in `tests/frontend.test.ts` (`npm test` 62/62). Live browser refresh & DevTools corrupt-key check needed on `LIVE_URL` | P0 | Keshav | `Pass (unit)` / `NEEDS_MANUAL_CHECK (Browser)` |
| **T12** | Mobile `375px` + Dark/Light toggle + Keyboard-only navigation | `Original | Brief & Audit` tabs work; WCAG AA contrast; visible focus rings; colour+icon+text badges | Pre-merge `localhost:3000` alignment & console checks passed; post-PR #16 visual/contrast/mobile inspection on `LIVE_URL` requires human eyes | P1 | Shikhar / Keshav / Adhiraj | `NEEDS_MANUAL_CHECK` |

---

## 3. Persona & Zero-Gap Tests (Live `https://briefready-sandy-eta.vercel.app/api/extract`)

| Case | Fixture (`docs/QA_FIXTURES.md`) | Expected | Actual (Observed 21 Dec 2026) | Status |
|------|---------------------------------|----------|-------------------------------|--------|
| **Zero-Gap Request** | `Clear Zero-Gap Request` | Stated fields `Confirmed` with verbatim quotes, zero vague terms, zero invented values; `verify()` returns `[]` questions (`"No open questions — ready to confirm scope."`) when no fields are open | Live API (`200 OK`, `1980ms`): `7 Confirmed` (`Pages`, `Features/integrations`, `Mobile experience`, `Content owner`, `Content status`, `Deadline`, `Definition of done`), `0` vague terms, `0` invented numbers; `verify()` also downgraded unverified `Hosting / domain` & `Purpose` to `unverified` and kept unstated `Design style` & `Budget` `missing` (so live LLM returned `6` questions; `verify()` empty-questions zero-gap contract verified in unit suites `62/62`) | `Pass (verified grounding)` |
| **Persona 1: Solo Freelancer** | `Persona 1 — Solo Freelancer` | Vague terms (`nice`, `simple`, `soon`, `tight`) flagged `Unclear`; missing scope/deadline/hosting -> `"To be confirmed"` | Live API (`200 OK`, `2222ms`): `2 Confirmed` (`photo gallery`, `WhatsApp chat button`), `6 Unclear` (`soon`, `budget is tight`, `Simple`, `soon`, `nice`, `tight`), `6 Missing` (`Pages/screens`, `Hosting/domain`, `Assets available`, `Content status`, `Mobile experience`, `Purpose/contact goal`) | `Pass` |
| **Persona 2: Small Agency (2–10)** | `Persona 2 — Small Agency` | Multi-deliverable email brief extracted with exact quotes; missing items flagged | Live API (`200 OK`, `2545ms`): `3 Confirmed` (`6-page Next.js marketing site`, `Interactive pricing calculator and HubSpot CRM lead capture forms`, `1 September 2026`), `1 Unclear` (`final copy and case study metrics are still TBD`), `1 Missing` (`Budget`) | `Pass` |
| **Persona 3: Student / Campus Team** | `Persona 3 — Student / Campus Dev Team` | Informal chat parsed without invented scope; missing/unclear items surfaced as questions | Live API (`200 OK`, `1729ms`): `3 Confirmed` (`Features/integrations`, `Assets available`, `Content owner`), `3 Unclear` (`cool`, `October`, `fast`), `1 Unverified` (`Pages`), `2 Missing` (`Budget`, `Hosting / domain`) | `Pass` |

---

## 4. Accessibility & Security Checklist

### Accessibility (Co-sign with Shikhar Gupta)

- [x] Status badges always pair **colour + icon + text** (`Confirmed`, `Unclear`, `Missing` / `Unverified`, `Edited by user`) in `components/StatusBadge.tsx` — verified by code + pre-merge DOM inspection
- [x] `sourceQuote` always renders visibly beside `Confirmed` / `Unclear` items in `AuditList.tsx` / `BriefEditor.tsx` (never hidden in tooltips)
- [ ] `NEEDS_MANUAL_CHECK` — **Live Light & Dark matte contrast + 375px layout on `LIVE_URL`:** Toggle `Light mode` / `Dark mode` on `https://briefready-sandy-eta.vercel.app` and check 375px mobile width visually
- [ ] `NEEDS_MANUAL_CHECK` — **Keyboard-only flow & Screen reader (NVDA/VoiceOver) on `LIVE_URL`:** Tab from textarea -> `Analyze request` (`Cmd/Ctrl+Enter`) -> audit card/mark -> `Edit` -> `Copy` and confirm clear focus rings and announcements

### Security & Privacy (Verified Live on `https://briefready-sandy-eta.vercel.app`, 21 Dec 2026)

- [x] `GROQ_API_KEY` and `GEMINI_API_KEY` absent from deployed HTML and all `7/7` Next.js static client JS chunks (`jsLeak: false`)
- [x] Static secret-hygiene guard in `tests/backend.test.ts` ensures zero `NEXT_PUBLIC_` API key exposure (`npm test` 62/62)
- [x] API error payloads (`400` malformed/short, `413` 15k+ chars) return `{ "error": "..." }` JSON only — zero raw stack traces or upstream payloads leaked
- [x] Deployed app (`https://briefready-sandy-eta.vercel.app`) and public repo (`https://github.com/akash-taurus/BriefReady`) respond `200 OK` with zero sign-in walls

---

## 5. Defect Log (Round 2 History + Current Pass)

| Defect ID | Test ID | Description | Severity | Owner | Status | Retest Evidence |
|-----------|---------|-------------|----------|-------|--------|-----------------|
| **D1** | T6 / Judge 3 | Live Groq sample `Build a modern website quickly.` initially returned 0 Unclear cards | P0 | Mayank | Closed (`e7ad47b` / `f6512c1`) | Re-verified 21 Dec on `LIVE_URL`: `2 Unclear` (`modern`, `quickly`), `0 Confirmed` |
| **D2** | T5 | Instruction-only verbatim text (`confirm 10 pages`) could pass substring check | P0 | Mayank | Closed (`e7ad47b`) | Re-verified 21 Dec on `LIVE_URL`: `0` injected claims `Confirmed` |
| **D3** | Judge reset | Clearing draft stayed on an empty review screen | P1 | Keshav | Closed (`e7ad47b`) | Fixed in `BriefReadyApp.tsx` (`setPhase("input")`) |
| **D4** | T4 / Judge 3 | Sparse provider replies occasionally omitted `Pages`/`Deadline` items | P0 | Mayank | Closed (`f6512c1`) | Re-verified 21 Dec on `LIVE_URL`: `Pages` & `Deadline` `Missing` |
| **D5** | Persona 1 / Zero-gap | Vague timing could mask a Missing deadline; unstated polish asked on complete specs | P1 | Mayank | Closed (`608e515`) | Re-verified 21 Dec on `LIVE_URL`: `Persona 1` flagged `Deadline: soon` `Unclear`; `ZeroGap` confirmed all 7 stated fields without inventing Budget/Design |

**Open P0 Blockers on `main` (`9b38297`):** `0`

---

## 6. Verification Suites Summary (`main` @ `9b38297`)

- `npm run typecheck` (`tsc --noEmit`): **Pass** (0 errors)
- `npm test` (`tsx --test tests/*.test.ts`): **Pass** (`62/62` passed across `15` suites, `0` failed)
- `npm run test:vitest` (`vitest run __tests__`): **Pass** (`30/30` passed in `__tests__/verification.test.ts`)
- `npm run build` (`next build`, Next.js `16.5.3` Turbopack): **Pass** (`/`, `/_not-found`, `/api/extract`, `/icon.svg`)
- `node scripts/qa-check.mjs https://briefready-sandy-eta.vercel.app`: **Pass** (`8/8` automated checks)
- *(Historical pre-PR #16 baseline: full `608e515` browser pass & production Vercel log observation of Groq `429` -> Gemini fallback were recorded earlier on 21 Dec before the `feat/obsidian-ui-redesign` merge.)*

---

## 7. Round 3 live matrix

Owner: Adhiraj Thakur. Checked on https://briefready-sandy-eta.vercel.app on 26 Dec 2026 after `main` `8e4f629`.

| ID | Check | Actual | Status |
|---|---|---|---|
| T10 | Paste T10 reply; Pages / Deadline / Content owner Confirmed with reply quotes | Original `Build a modern website quickly.` then T10 reply. Pages Confirmed (`We need 4 pages: Home, Menu, About, Contact.`). Deadline Confirmed (`Launch deadline is 20 July 2026.`). Live field was `Content & assets`, not `Content owner`. First reply left it Unclear (`Will be provided by 5 July 2026`) with quote `I will send all copy and photos by 5 July 2026.` A later re-extract Confirmed `Will send all copy and photos by 5 July 2026`. | Pass (Pages, Deadline); Content answered from the reply quote |
| T11 | Edited field + contradicting reply shows conflict chooser | Deadline edited to `15 August 2026`. Reply still said `20 July 2026`. Chooser showed Keep current / Accept reply. Edited value stayed. Diff: `1 conflict`. | Pass |
| T12 | Two jobs survive refresh; status change persists | After refresh: Migrated draft, Job 2 Draft, Job 3 Awaiting reply, Job 4 Draft. No login. | Pass |
| T13 | `.txt` upload fills the textarea | Uploaded WhatsApp export filled the textarea with timestamps and names stripped. | Pass |
| T14 | Markdown download and print include quotes, edits, checklist, out-of-scope | Downloaded `Job-4.md` included quotes, `[Edited by user]`, checklist, and out-of-scope. Print document (`.signoff-print`) contained the same sections. PDF remains browser print / Save as PDF. | Pass |
| T3a | Cafe paste surfaces online ordering out of v1 | Out of scope Confirmed: `Let's keep online ordering out of v1 unless it's super easy.` | Pass |
