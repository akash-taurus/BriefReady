# BriefReady — Round 2 Execution Index (MakeNoMistakes)

**Deadline Wed 23 Dec 2026, 10:00 AM IST · Target submit Tue 22 Dec evening · Akash submits only.**
**Judge rule:** public link, no sign-in, core flow works unaided: Paste → Extract → Verify → Review/Edit → Copy.

## Read in this order

1. [`../Round2-Execution-and-Submission-Plan.md`](../Round2-Execution-and-Submission-Plan.md) — master board, gates, packet tracker
2. Your own file below — your tasks, files, acceptance tests
3. `05-Mayank…` + `04-Sudhanshu…` — the two contracts everyone else consumes

Round 3 member notes live in [`../docs/ROUND3_CONTRIBUTIONS.md`](../docs/ROUND3_CONTRIBUTIONS.md) and at the end of each role file.

## Role Execution Packs

| # | Person | File | Round 2 outcome (single sentence) |
|---|--------|------|-----------------------------------|
| 1 | Akash Maheshwari — Lead & Architecture | [01-Akash-Maheshwari-Team-Lead-and-Architect.md](01-Akash-Maheshwari-Team-Lead-and-Architect.md) | Contracts frozen 19 Dec; v1 deployed 20 Dec; sole submitter 22 Dec |
| 2 | Keshav Bhandari — Frontend Lead | [02-Keshav-Bhandari-Frontend-Lead.md](02-Keshav-Bhandari-Frontend-Lead.md) | Working single-page split-screen app (P0) by 21 Dec |
| 3 | Shikhar Gupta — UI/UX & Interactive | [03-Shikhar-Gupta-UIUX-and-Interactive-Features.md](03-Shikhar-Gupta-UIUX-and-Interactive-Features.md) | Status tokens, badges, highlight spec, copy templates locked 19 Dec |
| 4 | Sudhanshu Sharma — Backend & AI | [04-Sudhanshu-Sharma-Backend-and-AI-Pipeline.md](04-Sudhanshu-Sharma-Backend-and-AI-Pipeline.md) | `/api/extract`: Groq→Gemini→heuristic, Zod-validated, by 20 Dec |
| 5 | Mayank Kumar Chauhan — Verification | [05-Mayank-Kumar-Chauhan-Verification-and-Core-Logic.md](05-Mayank-Kumar-Chauhan-Verification-and-Core-Logic.md) | `verify()` engine + tests proving unverified ⇒ never Confirmed, 19 Dec |
| 6 | Adhiraj Thakur — Research/QA/Docs | [06-Adhiraj-Thakur-Research-QA-and-Docs.md](06-Adhiraj-Thakur-Research-QA-and-Docs.md) | T1–T12 on deployed build + truthful README/PDF packet by 22 Dec noon |

## Dependency Graph (build in this order, parallel only where shown)

```text
G1 Akash: freeze types/schema ──┬─► M1 Mayank: verify() ──────┐
                                ├─► S1 Sudhanshu: prompt+Zod ──┼─► K2 Keshav: review/edit/copy ─► DEP1 Vercel v1 (20 Dec eve)
                                ├─► SH1 Shikhar: tokens/spec ──┘            │
                                └─► K1 Keshav: shell/input (parallel)       ├─► K3 persist/mobile/dark
                      S2 fallback+heuristic (needs M1 lexicon)              └─► Q1 Adhiraj tests ─► DOC1 packet ─► SUB1 Akash submits
```

**Blocking rule:** if G1 types change, Akash announces it the same hour — M1/S1/K1 re-sync immediately. No silent contract edits.

## Gates (do not start next gate with previous gate red)

| Gate | When | Exit criteria | Owner |
|------|------|---------------|-------|
| GATE 1 Contracts | 19 Dec | `lib/types.ts` frozen; M1 tests pass on sample; SH1 tokens done | Akash |
| GATE 2 Thin slice | 20 Dec eve | Deployed link: paste→extract→verify→render, sample works | Akash+Keshav |
| GATE 3 Complete P0 | 21 Dec | Edit, both copies, `localStorage`, mobile tabs work | Keshav |
| GATE 4 Submittable | 22 Dec | Judge script 9/9 incognito; Q1 P0 defects=0; packet drafted | Adhiraj+Akash |
| GATE 5 Submitted | 22 Dec eve | Akash submitted once; confirmation saved | Akash |

## Repo Ownership Map

| Path | Owner | Consumers |
|------|-------|-----------|
| `lib/types.ts` | Akash (freeze) | everyone |
| `lib/normalize.ts`, `lib/verification.ts`, `lib/heuristic.ts` (lexicon) | Mayank | Sudhanshu, Keshav, Shikhar |
| `lib/prompts.ts`, `lib/providers.ts`, `app/api/extract/route.ts` | Sudhanshu | Keshav |
| `app/page.tsx`, `components/*`, `lib/storage.ts` | Keshav | Shikhar (spec), Adhiraj (tests) |
| `components/StatusBadge.tsx` + tokens/classes | Shikhar (spec) → Keshav (build) | all UI |
| `README.md`, test log, PDF evidence sections | Adhiraj | Akash (submission) |

## Frozen Contracts (change only via Akash)

> **Published v1 — 20 Dec 2026:** [`../lib/types.ts`](../lib/types.ts) is the source of truth. Import from there; never redefine locally. It also defines `RawBriefItem`, `ExtractionResult`, `ExtractRequest/Response/ErrorResponse`, `BriefDraft` (localStorage), `STATUS_LABELS`, and `UNRESOLVED_VALUE`.

```ts
type Status = 'confirmed' | 'unclear' | 'missing' | 'unverified';
interface BriefItem { id: string; field: string; value: string;
  status: Status; sourceQuote: string | null; numbersOrDates: string[]; editedByUser?: boolean; }
POST /api/extract { originalText: string }
 → { items: BriefItem[]; vagueTerms: string[]; missingFields: string[]; questions: string[] }
Errors: 400 too-short · 413 too-long · 502 provider/schema · 503 all providers down (heuristic should prevent 503 in UI path)
```

Statuses: `Confirmed`=verbatim quote found · `Unclear`=vague wording · `Missing/Unverified`=“To be confirmed” + question. Badge always colour+icon+text.

## Stack (frozen)

Next.js App Router + React + TypeScript + Tailwind + shadcn/ui · API routes in-repo · Groq GPT-OSS 120B → Gemini Flash → heuristic · Zod · `localStorage` only · Vercel. Keys: server env only (`GROQ_API_KEY`, `GEMINI_API_KEY`), never `NEXT_PUBLIC_*`, never in chat/repo.
