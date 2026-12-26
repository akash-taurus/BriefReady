# 01 — Akash Maheshwari · Team Lead & Architecture — Execution Pack

**Round 2 outcome:** Contracts frozen **19 Dec**, v1 deployed **20 Dec eve**, sole submission filed **22 Dec eve**.
**You own task IDs:** G1, DEP1 (co), DOC1 (co), SUB1. **PDF sections:** §3 solution, §8 plan, §11 team.

## First 2 Hours (19 Dec, in order)

- [ ] Create repo: Next.js (App Router, TS, Tailwind) + shadcn/ui; `.env.example` (`GROQ_API_KEY=`, `GEMINI_API_KEY=`, model vars optional); `.env.local` gitignored
- [ ] Write `lib/types.ts` (frozen contract in Index §Frozen Contracts) and publish to team
- [ ] Create `app/api/extract/route.ts` stub returning empty valid JSON; `app/page.tsx` stub rendering “BriefReady” — repo must run (`npm run dev`) within the hour
- [ ] Post decision log (5 rows below) in README; announce Gate 1 deadline

## Your Task Sequence

| ID | Task | Due | Acceptance test |
|----|------|-----|-----------------|
| G1a | Freeze types/schema/statuses + repo layout | 19 Dec | M1/S1/K1 start coding against it without questions |
| G1b | Decision log in README: D1 Next monolith · D2 Groq→Gemini→heuristic · D3 verify in code not prompt · D4 `localStorage` no auth/DB · D5 unverified⇒Missing | 19 Dec | Log + rejected alternative per row |
| DEP1a | Vercel project connected; env keys set **in Vercel dashboard** (never chat) | 20 Dec | Stub deployed, URL opens incognito |
| DEP1b | Deploy v1 when K2 thin slice works; redeploy at every gate | 20–22 Dec | Judge script passes on live URL |
| DOC1a | Updated PDF: replace plan-tense with built-tense; §changes honest | 22 Dec noon | No feature claimed that Q1 didn't pass |
| SUB1 | Submit packet once via group link; save confirmation screenshot | **22 Dec eve** | Confirmation stored; team informed same night |

## Build Spec You Enforce

```text
Browser ──POST {originalText}──► /api/extract ──► Groq ──fail──► Gemini ──fail──► heuristic
                                   │ Zod validate        │
                                   ▼                     ▼
                          Mayank verify() ──► Keshav render (only after verify)
Storage: localStorage only. Secrets: server env only. Nothing auto-sent.
Cut line (P2→Round 3): reply re-analysis, exports, multi-client records, accounts/DB/sync.
```

## Dependencies & Gates

- **Blocks everyone:** G1. If types must change → you edit, announce same hour, owners re-sync.
- **Waiting on:** M1 tests (Gate 1), S2 fallback proof, K2 working slice (Gate 2), Q1/DOC1 (Gate 4).
- **Daily 15-min control:** update master board (`../Round2-Execution-and-Submission-Plan.md`) statuses; clear blockers in order G1→M1/S1/SH1→K2→DEP1.

## Risks You Own (mitigation already decided — don't re-open)

| Risk | Mitigation | Trigger to invoke |
|------|-----------|-------------------|
| Provider down during judging | Heuristic fallback (S2) | Simulated-failure test fails |
| Scope creep | P2 list above; new idea ⇒ Round 3 list | Anyone proposes accounts/exports |
| Broken/locked submission links | Incognito test every link; public repo | Any 401/login wall in test |
| Deadline slip | Submit 22 Dec eve; 23 Dec = buffer only | Gate 4 not green by 22 Dec 18:00 ⇒ cut P1, submit P0 |

## Submission Contributions (your sections)

- **Changes vs plan:** heuristic fallback added; `[add actual deltas only]`; P2 items deferred to R3 with reasons.
- **Round 3 improvements (final wording):** ① reply re-analysis diffing ② saved client job records/statuses ③ sign-off PDF/Markdown export + `.txt` chat intake.
- **Disclosure line (PDF+README):** Next.js/React/TS/Tailwind/shadcn/ui/Zod/Vercel; Groq GPT-OSS 120B primary, Gemini Flash fallback, heuristic offline fallback; no server storage of pasted text; `localStorage` only.

## Definition of Done

- [ ] Gate 1–5 each met on schedule; v1 live 20 Dec eve
- [ ] Judge script 9/9 on final URL (run it yourself incognito)
- [ ] Packet items 1–7 assembled; SUB1 confirmation saved
- [ ] Every team member can state: *no verbatim quote ⇒ never Confirmed*

**Do not:** add auth/DB before Gate 3 · let parallel type definitions exist · submit from anyone else's account · plan first submission for 23 Dec morning.

## Round 3 work (Akash Maheshwari)

Recorded in [`../docs/ROUND3_CONTRIBUTIONS.md`](../docs/ROUND3_CONTRIBUTIONS.md).

- Froze `JobRecord`, `JobStatus`, `ReplyDiff`, and `OutOfScopeItem` in `lib/types.ts`.
- Announced optional verified `outOfScope` on the extract response.
- Kept public no-login `localStorage` jobs (`briefready:jobs:v1`).
- Owns merging the Round 3 stack to `main` and the Vercel deploy.
