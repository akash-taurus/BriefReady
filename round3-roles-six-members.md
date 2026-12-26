# BriefReady — Round 3 roles for all six members

**Team:** MakeNoMistakes · CodeWarriors India 2026  
**Window:** Sat 26 Dec 2026, 23:59 IST to Tue 29 Dec 2026, 23:59 IST (72 hours)  
**Deadline:** Tuesday 29 Dec 2026, 23:59 IST  
**Repo:** `Z:\CODEBASE\BreifReady`  
**Live app:** https://briefready-sandy-eta.vercel.app  
**GitHub:** https://github.com/akash-taurus/BriefReady  
**Sources:** Round 3 work-split canvas, Round 2 PDF section 8, `docs/REPLY_DIFF_DESIGN.md`, `docs/QA_FIXTURES.md`

All six people stay assigned. No role is dropped or merged. Work starts only after the Round 3 clock opens at Sat 26 Dec 2026, 23:59 IST. Planning before that is allowed.

Completed Round 3 work is listed under each member in [`docs/ROUND3_CONTRIBUTIONS.md`](docs/ROUND3_CONTRIBUTIONS.md). Live Pass still requires the deployed URL.

**Judge rule:** the product must open on a public link with no sign-in. Keep the existing flow working: Paste, Extract, Verify, Review/Edit, Copy. Round 3 adds the three named improvements on top of that flow.

**Read first:** `lib/types.ts`, `docs/REPLY_DIFF_DESIGN.md`, `docs/QA_FIXTURES.md` (T10 and T3a), `app/api/extract/route.ts`, `lib/verification.ts`, `lib/storage.ts`, `components/BriefReadyApp.tsx`.

**Pipeline order:** extract, Zod validate, `verify()`, then render. A Confirmed item always needs a verbatim quote. Quotes for a reply are checked against the reply text.

---

## Three improvements and hours

| # | Improvement | Hours | Owners |
|---|---|---|---|
| 1 | Reply re-analysis | Mayank diff engine ~16h · Sudhanshu reply extract ~14h · Keshav UI ~24h | Three owners, in parallel |
| 2 | Saved client job records | List/statuses ~24h · mid-project scope additions ~16h | Keshav UI + Mayank diff reuse; Akash types |
| 3 | Sign-off exports + `.txt` intake | Backend parser / out-of-scope ~16h · download-print UI ~20h | Sudhanshu + Mayank backend; Keshav UI; Shikhar layout |

Hindi-English code-mixed support is a stretch goal in the Round 2 PDF. Do not start it until Gate C is green (all three improvements demoable).

**Never cut:** reply diff, job list, Markdown + print export, `.txt` intake, fail-closed verify, existing core flow.  
**Keep out:** accounts, database, cloud sync, custom PDF binary library. PDF = browser print / Save as PDF.

---

## Ownership map

| Path / surface | Owner | Everyone else |
|---|---|---|
| `lib/types.ts` Round 3 contracts | Akash | Import these types. Do not invent a local shape. |
| `lib/verification.ts` + `diffBrief()` | Mayank | UI renders only this output. |
| `app/api/extract`, prompts, providers, `.txt` parser | Sudhanshu | Keshav must not put parser logic in the UI. |
| `components/*`, `lib/storage.ts`, job workspace | Keshav | Shikhar writes specs, not page plumbing. |
| Reply / diff / job / sign-off specs + copy | Shikhar | Keshav must not invent strings. |
| Live QA, fixtures, README, Round 3 PDF truth | Adhiraj | Mark Pass only from the deployed URL. |
| Vercel deploy, cut-line, packet | Akash + Keshav | Public, no sign-in. |

Blocking rule: if `lib/types.ts` changes, Akash announces it in the same hour. No silent contract edits.

Suggested `JobRecord` shape for Akash to freeze: `{ id, title, status, originalText, replyTexts[], items, checklist, outOfScope[], savedAt }`. `JobStatus` is `draft` | `awaiting` | `confirmed`.

---

## 1. Akash Maheshwari — Team Lead and Architecture

**Round 3 outcome:** contracts frozen in hours 0–4; public deploy at three gates; packet filed before Tuesday 23:59 IST.  
**Estimated hours:** ~20h  
**Owns:** G3, DEP3, cut-line, integration, submission packet  
**Does not own:** `diffBrief()`, prompt text, page plumbing, live test matrix

### Tasks

| ID | Work | Hours | When | Done when |
|---|---|---|---|---|
| G3 | Freeze `JobRecord`, `JobStatus` (`draft` / `awaiting` / `confirmed`), `ReplyDiff`, and `OutOfScope` in `lib/types.ts`. Shape: `{ id, title, status, originalText, replyTexts[], items, checklist, outOfScope[], savedAt }` | 4h | Hour 0–4 | Keshav, Mayank, and Sudhanshu can start without inventing fields |
| A3a | Keep decision D4: browser `localStorage` only, no accounts, no database. Keep new account/DB proposals off the Round 3 list | 2h | Whole window | Public URL still opens with no login |
| A3b | Daily blocker order: G3, then Mayank/Sudhanshu/Shikhar, then Keshav, then deploy | 4h | Daily | No owner waits more than 2 hours on types or specs |
| DEP3 | Redeploy Vercel at hours 24, 48, and 64. Incognito check: existing 9-step judge script plus the Round 3 demo path | 6h | Gates | A judge can run all three improvements with no sign-in |
| A3c | Enforce the cut-line: multilingual stretch, custom PDF library, CRM extras | 2h | After hour 48 | Scope stays on the never-cut list |
| SUB3 | Round 3 PDF packet. Each member files their own entry before Tuesday 23:59 IST | 4h | Hour 60–72 | Confirmation saved; all six entries filed |

### Deliverable by the deadline

- Frozen Round 3 types in the repo
- Live public URL where reply, jobs, export, and `.txt` intake work
- Honest Round 3 packet that lists only features Adhiraj marked Pass on the deployed build

---

## 2. Keshav Bhandari — Frontend Lead

**Round 3 outcome:** reply UI, job workspace, export buttons, and `.txt` upload, without breaking paste, review, edit, and copy.  
**Estimated hours:** ~24h reply UI + ~24h job list/statuses + ~10h scope-addition UI + ~20h download-print UI. Those windows overlap, so elapsed time is ~40–48h (hours 12–52). Do not treat this as 78 serial hours. Shikhar delivers specs by hour 12, then the three surfaces can be polished in overlapping windows.  
**Owns:** K3a–K3d UI, multi-job `lib/storage.ts`, `components/BriefReadyApp.tsx` wiring  
**Does not own:** `diffBrief()` rules, WhatsApp parser internals, prompts, types freeze

### Tasks

| ID | Work | Hours | When | Done when |
|---|---|---|---|---|
| K3a | Paste-reply panel + diff summary + per-conflict choice. Keep the existing flow intact | 24h | Hour 12–36 | After the T10 reply is pasted, Pages / Deadline / Content owner show Confirmed with reply quotes |
| K3b | Multi-job workspace: create, switch, rename, status `draft` to `awaiting` to `confirmed`. Migrate old key `briefready:draft:v1` into the first job | 24h | Hour 20–44 | Two jobs survive refresh; a corrupt key returns to a clean start |
| K3c | Markdown download, print / Save as PDF, `.txt` upload. Sign-off doc includes quotes, edits, checklist, out-of-scope | 20h | Hour 28–48 | Downloaded `.md` opens cleanly; print layout is readable |
| K3d | On a confirmed job, paste a later client message and run the same diff path | 10h UI (Mayank 6h logic) | Hour 36–52 | New scope appears as a diff row; earlier `editedByUser` edits remain |
| K3e | Smoke the redeploy with Akash | 2h | Hour 24, 48, 64 | Incognito reply + jobs + export work |

### Boundary

- Diff counts and conflict copy come from Shikhar's locked strings
- Render status only from Mayank's verified / diff output
- Sudhanshu's helper parses `.txt`; the UI only reads the file and passes text on
- Storage shape must stay inside Akash's `JobRecord`

### Deliverable by the deadline

- Deployed UI for reply re-analysis, two jobs, Markdown + print, and `.txt` upload
- Refresh, mobile tabs, and copy actions still work
- Existing single-draft data migrates into the first job

---

## 3. Shikhar Gupta — UI/UX and Interactive Features

**Round 3 outcome:** Keshav is not waiting on specs after hour 12; the sign-off document and new states follow the existing badge rules.  
**Estimated hours:** ~12h specs + ~8h a11y / print visual + ~4h PDF legend = ~24h  
**Owns:** SH3 specs, copy, conflict/job/out-of-scope visuals, a11y pass  
**Does not own:** `BriefReadyApp` plumbing, verification logic, API

### Tasks

| ID | Work | Hours | When | Done when |
|---|---|---|---|---|
| SH3a | Spec the reply panel, diff summary (`3 answered · 1 conflict · 2 still open`), and conflict chooser | 4h | Hour 0–8 | Keshav can start K3a without inventing strings |
| SH3b | Job list + status chips: Draft / Awaiting reply / Confirmed. Colour + icon + text | 3h | Hour 0–10 | Status is never colour-only |
| SH3c | Sign-off Markdown / print layout + out-of-scope section. Out-of-scope stays calm, not error-styled | 5h | Hour 0–12 | Print specimen shows quotes, Edited by user, checklist, and out-of-scope |
| SH3d | Empty / error copy: reply too short, `.txt` fail, export fail, no jobs | 2h | Hour 8–12 | No state is blank or technical |
| SH2b | Accessibility on the deployed build: reply, jobs, export, keyboard, light/dark, 375px | 8h | Hour 40–60 | Checklist signed with Adhiraj, or defects filed |
| SH3e | Keep the Round 3 PDF legend identical to the app | 2h | Hour 56–68 | PDF and UI use the same status language |

### Boundary

- Specs and copy belong to Shikhar; implementation belongs to Keshav
- Do not invent a new status name or colour
- Diff counts must match Mayank's transitions; the UI must not invent its own counts

### Deliverable by the deadline

- Locked Round 3 spec pack (reply, diff, jobs, sign-off, out-of-scope)
- Accessibility notes in Adhiraj's QA log
- Print / Markdown specimen a judge can open

---

## 4. Sudhanshu Sharma — Backend and AI Pipeline

**Round 3 outcome:** reply extraction uses the same pipeline; out-of-scope and WhatsApp `.txt` intake stay schema-valid; the fallback chain still works.  
**Estimated hours:** ~14h reply extract + ~16h parser / out-of-scope = ~30h  
**Owns:** S3a–S3c, prompts, `/api/extract` reply path, ingest helper  
**Does not own:** final Confirmed status, `diffBrief()`, job list UI

### Tasks

| ID | Work | Hours | When | Done when |
|---|---|---|---|---|
| S3a | Reply extraction through `/api/extract` on the reply text. Keep the API shape essentially unchanged. Verify quotes against the reply, not the original request | 14h | Hour 4–18 | A hallucinated reply quote is downgraded and never Confirmed |
| S3b | Extract explicit out-of-scope lines (for example "online ordering out of v1") with a verbatim quote | 8h | Hour 12–24 | The T3a cafe paste surfaces that out-of-v1 line |
| S3c | WhatsApp `.txt` parser: strip timestamps and names, keep client messages, window to the 12,000-character cap or return a clear limit error | 8h | Hour 12–28 | A typical export does not die on 413; the textarea fills or analyze runs |
| S3d | Keep Groq to Gemini to heuristic, Zod, timeouts, and server-only keys | 2h | Whole window | Reply path still returns fallback 200 |
| S3e | Multilingual prompt work only if Gate C is green and Akash agrees | stretch | Hour 48+ | Core 3 are untouched until then |

### Boundary

- Provider JSON is a proposal; Confirmed is decided by Mayank's `verify()` / `diffBrief()`
- If the length cap changes, update Keshav's client guard and Adhiraj's T3b in the same pass
- Do not log client text; keys stay in server env

### Deliverable by the deadline

- Live reply extraction, with quotes taken from the reply text
- Out-of-scope extraction + `.txt` parser helper
- Fallback chain still alive on the reply and `.txt` paths

---

## 5. Mayank Kumar Chauhan — Verification and Core Logic

**Round 3 outcome:** `diffBrief()` fails closed; a new Confirmed item needs a verbatim reply quote; `editedByUser` is never overwritten silently.  
**Estimated hours:** ~16h diff engine + ~4h out-of-scope verify + ~6h scope-addition matching = ~26h  
**Owns:** M3a, M3b, out-of-scope verification, diff tests  
**Does not own:** API route, React UI, storage

### Tasks

| ID | Work | Hours | When | Done when |
|---|---|---|---|---|
| M3a | Implement `diffBrief()` from `docs/REPLY_DIFF_DESIGN.md`: match by `id`, then normalized `field`. Apply the transition table | 10h | Hour 4–16 | T10 makes Pages / Deadline / Content owner Confirmed with a reply quote |
| M3b | Conflict rules: never silently overwrite `editedByUser`; contradictory Confirmed becomes Unclear + conflict note. Unit-test every transition row | 6h | Hour 8–20 | Hallucinated reply quotes downgrade under R2/R3; existing 62 + 30 tests stay green |
| M3c | Apply the same quote verify to out-of-scope items: no Confirmed without a verbatim quote | 4h | Hour 16–28 | An invented out-of-scope line never shows as Confirmed in the audit |
| M3d | Mid-project addition: new message on a confirmed job runs the same `diffBrief()`, existing edits preserved | 6h | Hour 36–48 | Keshav's UI receives a stable diff payload |
| M3e | Diff summary counts equal actual transitions | 2h | Hour 20–24 | UI text "3 answered · 1 conflict" matches the engine |

### Boundary

- Pure functions only: no I/O, no LLM, no secrets
- Verify quotes against the reply text; do not Confirm a new item from the original request quotes
- Keshav's highlight / match path must keep using the same `normalize()`

### Deliverable by the deadline

- `diffBrief()` + tests in the repo
- Acceptance: Missing does not become Confirmed without a reply quote; conflicts are surfaced; counts are correct
- Existing verification guarantee still holds

---

## 6. Adhiraj Thakur — Research, QA, and Docs

**Round 3 outcome:** all three improvements Pass on the deployed URL; docs describe only live behaviour.  
**Estimated hours:** ~8h fixtures + ~16h live QA + ~8h README/PDF = ~32h  
**Owns:** Q3, Round 3 fixtures, QA log, README, PDF evidence  
**Does not own:** feature code; never mark Pass by reading code

### Tasks

| ID | Work | Hours | When | Done when |
|---|---|---|---|---|
| Q3a | Fixtures: live T10 reply, conflict reply, two jobs, Markdown/print, WhatsApp `.txt`, T3a out-of-scope, mid-project addition | 8h | Hour 0–20 plan / freeze after the clock opens | Every fixture has a written expected result |
| Q3b | Live matrix on the deployed URL: reply, conflict, two jobs, export, `.txt`, existing 9-step judge script | 16h | Hour 40–64 | P0 defects = 0; failures go to the owner and are retested |
| Q3c | Accessibility pass with Shikhar on the new screens | 4h | Hour 48–60 | Keyboard can run reply, then diff, then export |
| DOC3 | README + Round 3 PDF list only Q3-passed features. Mention multilingual support only if it shipped | 8h | Hour 52–68 | A judge finds no unsupported claim |
| SUB3b | Prepare role + built-part notes so each member can file their own entry | 2h | Hour 60–72 | All six can file before 23:59 IST |

### Boundary

- Test the deployed URL; a local happy path is not enough
- Do not describe Round 3 features as shipped until they Pass live
- Defect owners: UI Keshav, spec Shikhar, API Sudhanshu, diff Mayank, deploy Akash

### Deliverable by the deadline

- Round 3 QA log with Pass/Fail + evidence
- README / PDF that match the live build
- Documented incognito judge path: sample, copy, T10 reply, conflict, second job, Markdown/print, `.txt` upload

---

## Hours at a glance

| Member | Role | Estimated hours | Primary work |
|---|---|---|---|
| Akash Maheshwari | Lead and Architecture | ~20h | Contracts, deploy, packet; unblocks all three improvements |
| Keshav Bhandari | Frontend Lead | ~40–48h elapsed (reply 24 + jobs 24 + export 20 + scope UI 10, overlapped) | UI for all three improvements |
| Shikhar Gupta | UI/UX | ~24h | Specs + sign-off layout + a11y |
| Sudhanshu Sharma | Backend and AI | ~30h | Reply extract 14h + parser/out-of-scope 16h |
| Mayank Kumar Chauhan | Verification | ~26h | Diff engine 16h + out-of-scope verify + scope-addition match |
| Adhiraj Thakur | QA and Docs | ~32h | Live proof + truthful packet |

Keshav owns the heaviest UI load. In the six-person split, Shikhar removes spec wait and owns print visuals, Mayank and Sudhanshu run the engine and parser in parallel, and Adhiraj starts live proof after hour 40.

---

## 72-hour gates

| When | Focus | Exit |
|---|---|---|
| Fri 25 Dec | Plan only | This file agreed |
| Sat 26 Dec 23:59 | Clock opens. Akash types. Shikhar specs. Mayank + Sudhanshu engines | Gate A: types + specs + diff tests compile |
| Sun 27 Dec | Reply thin slice + job list shell | Gate B: T10 local + first deploy |
| Mon 28 Dec | Jobs, exports, `.txt`, out-of-scope, scope addition | Gate C: all three improvements demoable |
| Tue 29 Dec daytime | Adhiraj live QA, existing 9-step script, PDF/README | Gate D: P0 = 0 |
| Tue 29 Dec 23:59 | Hard stop. All six file their own entries | Submitted |

---

## Judge demo path (must work before Tuesday)

1. Open the public URL, run the sample request, copy the questions  
2. Paste the T10 reply: Pages, Deadline, and Content owner become Confirmed with reply quotes  
3. Edit a field, paste a contradicting reply: the conflict chooser appears, with no silent overwrite  
4. Create a second job, change its status, refresh  
5. Download Markdown and print the sign-off brief, including the out-of-scope section  
6. Upload a WhatsApp `.txt` export  

T10 reply fixture:

```text
Hey, answering your questions:
1. We need 4 pages: Home, Menu, About, Contact.
2. Launch deadline is 20 July 2026.
3. I will send all copy and photos by 5 July 2026.
```

Live app: https://briefready-sandy-eta.vercel.app  
Repo: https://github.com/akash-taurus/BriefReady
