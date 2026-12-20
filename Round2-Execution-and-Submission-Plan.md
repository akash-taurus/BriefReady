# BriefReady — Round 2 Execution Plan (MakeNoMistakes)

**Deadline:** Wed **23 Dec 2026, 10:00 AM IST** (strict). **Target submit: Tue 22 Dec evening.**
**Submitter:** Akash Maheshwari only · **Rule:** judge opens link, no sign-in, completes core flow unaided.
**Core flow:** Paste → Extract → Verify → Split-screen review → Edit → Copy questions/brief.

## Priority (cut from bottom if behind)

| Pri | Scope | Rule |
|-----|-------|------|
| **P0 — must ship** | Input+sample+guard · `/api/extract` (Groq→Gemini→heuristic) · verification engine · split-screen badges+quotes · inline edit · copy questions/brief · `localStorage` · public Vercel deploy | Never cut. Protect at cost of P1/P2. |
| **P1 — should ship** | Bidirectional highlight · mobile tabs · dark mode · retry banner · 2-step progress polish | Ship if P0 works on deployed link. |
| **P2 — defer to R3** | Reply re-analysis · exports · multi-client records | List under Round 3 improvements. |

## Master Task Board

| ID | Task | Owner | Files | Depends | Due | Acceptance |
|----|------|-------|-------|---------|-----|------------|
| G1 | Freeze contracts: types, schema, statuses, repo layout | Akash | `lib/types.ts`, README §decisions | — | 19 Dec | All roles code against identical types; no role invents fields |
| M1 | `normalize()` + `verify()` + downgrade rules R1–R5 + unit tests | Mayank | `lib/normalize.ts`, `lib/verification.ts`, tests | G1 | 19 Dec | Hallucinated-quote fixture → Missing, never Confirmed |
| S1 | Prompt + Zod schema + `/api/extract` happy path | Sudhanshu | `lib/prompts.ts`, `app/api/extract/route.ts` | G1 | 19–20 Dec | Sample request → schema-valid JSON |
| S2 | Provider fallback + timeouts + heuristic last-resort extractor | Sudhanshu+Mayank | `lib/providers.ts`, `lib/heuristic.ts` | S1,M1 | 20 Dec | Kill Groq → Gemini serves; kill both → heuristic serves |
| SH1 | Tokens, `StatusBadge`, highlight spec, WhatsApp copy template | Shikhar | `components/StatusBadge.tsx`, spec in README/PR | G1 | 19 Dec | Badge = colour+icon+text; AA contrast light/dark |
| K1 | Page shell: input state, sample button, guard, 2-step processing | Keshav | `app/page.tsx`, `components/InputPanel.tsx` | G1,SH1 | 20 Dec | Empty→prompt, no API call; nothing renders pre-verify |
| K2 | Split-screen review, audit list, brief editor, checklist, copy actions | Keshav | `SplitReview/AuditList/BriefEditor/QuestionsPanel.tsx` | M1,S1,SH1 | 20–21 Dec | Edit→“Edited by user”; both copies paste clean |
| K3 | Persist, mobile tabs, dark mode, retry/empty states | Keshav | `lib/storage.ts`, layout CSS | K2 | 21 Dec | Refresh restores draft; mobile tabs work |
| Q1 | Test matrix T1–T12 on **deployed** build; defect list | Adhiraj | test log in repo/issues | DEP1 | 21–22 Dec | P0 defects = 0; P1 defects logged/noted |
| DOC1 | README + Updated PDF + features/changes/R3-improvements | Adhiraj+Akash+Shikhar | `README.md`, PDF | Q1 draft | 22 Dec noon | Every claim matches deployed build |
| DEP1 | Vercel deploy (v1 early, then final), env keys server-side | Akash+Keshav | Vercel project | K2 | **20 Dec eve: v1** | Incognito judge script (§below) passes |
| SUB1 | Leader submits packet via group link | **Akash** | submission form | DOC1,Q1,DEP1 | **22 Dec eve** | Confirmation saved/screenshot |

## Schedule

| When | Focus | Exit gate |
|------|-------|-----------|
| **Sat 19 Dec** | G1 → M1,S1,SH1 in parallel; scaffold repo | **GATE 1:** contracts frozen, verification tests pass on sample |
| **Sun 20 Dec** (opens 10 AM) | S2,K1,K2 thin slice; deploy v1 evening | **GATE 2:** deployed link runs Paste→Verify→Render |
| **Mon 21 Dec** | K2 finish, K3, copy formats; Q1 first pass | **GATE 3:** edit+copy+persist work on mobile+desktop |
| **Tue 22 Dec** | Q1 full matrix, a11y, DOC1, incognito run, **SUB1 evening** | **GATE 4:** judge script 9/9; packet complete |
| **Wed 23 Dec ≤10 AM** | Buffer only — verify submission, fix broken link if flagged | No first-time submissions planned here |

## Submission Packet Tracker (submit in this order)

- [ ] 1 Working link (Vercel, public, incognito-verified) — DEP1
- [ ] 2 Repo link (public, README with setup) — DOC1
- [ ] 3 Updated PDF (built product, not Round 1 plan) — DOC1
- [ ] 4 Completed-features list (= deployed reality) — DOC1
- [ ] 5 Tech & implementation details (stack, pipeline, verification) — Sudhanshu/Mayank
- [ ] 6 Changes vs original plan (honest deltas; incl. heuristic fallback) — Akash
- [ ] 7 Three Round 3 improvements: ① reply re-analysis diffing ② saved multi-client records ③ sign-off exports + `.txt` intake
- [ ] 8 Akash submits once, before deadline; save confirmation

## Judge Script (must pass 9/9 incognito)

1. Opens, no login wall → 2. Sample → Analyse → Extracting→Verifying → 3. “modern/quickly”=Unclear, unstated pages=“To be confirmed” → 4. Item click highlights quote → 5. Edit → “Edited by user” → 6. Copy questions pastes clean → 7. Refresh restores draft → 8. Mobile width = tabs → 9. Empty input prompts; API down = retry banner, text intact.

## Daily Control (15 min)

Each morning: update task board IDs → status; clear blockers in dependency order (G1→M1/S1/SH1→K2→DEP1); anyone blocked by a contract gap escalates to Akash same hour. No new features after Gate 3 without Akash approval.

**Detail files:** `roles/00-Index…` (gates/ownership) · `roles/01…06…` (per-person execution packs).
