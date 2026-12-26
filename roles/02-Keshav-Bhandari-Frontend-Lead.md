# 02 — Keshav Bhandari · Frontend Lead — Execution Pack

**Round 2 outcome:** P0 single-page app working on deployed Vercel link by **21 Dec** (thin slice deployed 20 Dec eve).
**You own:** K1, K2, K3 · `app/page.tsx`, `components/*`, `lib/storage.ts`. **Consume:** G1 types, M1 verdicts, S1/S2 API, SH1 tokens.

## First Actions (19–20 Dec)

- [ ] Build `InputPanel` shell against frozen types (don't wait for API — mock with M1-shaped sample JSON)
- [ ] Implement state machine exactly: `phase: 'input'|'processing'|'review'`, `processingStep: 1|2` (Extracting→Verifying)
- [ ] Wire `POST /api/extract`; branches: success→review, error→retry banner **with textarea text preserved**

## Task Sequence

| ID | Build | Files | Acceptance test |
|----|-------|-------|-----------------|
| K1a | Textarea + “Try sample request” + sensitive-data notice; trim-length guard → inline prompt, **no API call** | `InputPanel.tsx` | Empty/“hi” ⇒ prompt, network tab shows no `/extract` call |
| K1b | Analyse → 2-step progress; **render nothing until verify returns** | `app/page.tsx` | No brief flash during processing |
| K2a | Split-screen: left verbatim text w/ `<mark>` highlights (locate via Mayank `normalize`+`indexOf`), right `AuditList` grouped Confirmed/Unclear/Missing w/ counts | `SplitReview.tsx`, `AuditList.tsx` | Sample: modern/quickly amber; missing pages grey “To be confirmed” |
| K2b | Click item⇄highlight both ways: active ring + `scrollIntoView({block:'center'})` + focus | K2a files | Mouse + keyboard pass; mobile: switching tabs acceptable interim |
| K2c | Audit ⇄ Editable Brief switch; every field + checklist item inline-editable; unresolved init “To be confirmed”; any edit ⇒ `editedByUser=true` + tag | `BriefEditor.tsx` | Edit a field ⇒ tag appears, quote-badge unchanged visually distinct |
| K2d | `QuestionsPanel`: Unclear+Missing prioritised; **Copy for WhatsApp/Email** (plain numbered text) separate from **Copy Brief**; copied-feedback state | `QuestionsPanel.tsx` | Paste into WhatsApp/email: clean, no markdown tables; zero-gap ⇒ “No open questions — ready to confirm scope.” |
| K3a | `localStorage` save `{originalText, items, savedAt}`; load with shape-check (bad shape ⇒ input state, no crash) | `lib/storage.ts` | Edit → refresh → restored; corrupt key → clean input |
| K3b | Mobile: split ⇒ tabs `Original \| Brief & Audit`; dark-mode toggle w/ SH1 tokens; visible focus rings; semantic labels | layout/`StatusBadge` use | 375px width + keyboard-only run-through passes with Shikhar/Adhiraj |
| K3c | Error/empty states: retry banner (text intact), too-short prompt, no-open-questions | K1/K2d | Kill API in devtools ⇒ banner, text still in box |

## Data Contract (consume verbatim — from Index)

```ts
POST /api/extract { originalText } → { items: BriefItem[]; vagueTerms: string[]; missingFields: string[]; questions: string[] }
// BriefItem: { id, field, value, status: 'confirmed'|'unclear'|'missing'|'unverified', sourceQuote: string|null, numbersOrDates: string[], editedByUser? }
```

## Dependencies

- **Blocked by:** G1 (types) → start K1 immediately with mocks; S1/M1 for real data.
- **Blocks:** DEP1 v1 (needs K2a), Q1 (needs deployed K3).
- **Spec from:** SH1 (tokens, badge, copy template) — if unspecified, use Index defaults, note it for Shikhar, don't invent a second system.

## If Behind (cut in this order)

1. Highlight polish → single-direction click (right→left) only. 2. Dark mode → system/theme toggle basic. **Never cut:** guard, no-pre-verify rule, edit+tag, both copies, persist, text-preservation on error.

## Verify Command Set (run before handing to Adhiraj)

```bash
npm run build   # must pass clean — this is what Vercel runs
npm run dev     # manual: sample flow, refresh-restore, offline-retry, 375px tabs
```

## Definition of Done

- [ ] Judge script 9/9 on deployed URL (with Akash/Adhiraj)
- [ ] No key in client bundle (devtools/network: only `/api/extract` calls)
- [ ] Refresh-safe, mobile-safe, keyboard-safe, light+dark — evidenced, not asserted

**Do not:** clear textarea on submit/error · render draft pre-verification · store anything server-side · invent status names/colours.

## Round 3 work (Keshav Bhandari)

Recorded in [`../docs/ROUND3_CONTRIBUTIONS.md`](../docs/ROUND3_CONTRIBUTIONS.md).

- Reply panel, diff summary, and conflict chooser.
- Multi-job workspace with Draft / Awaiting reply / Confirmed, including `briefready:draft:v1` migration.
- Markdown download, print / Save as PDF, and `.txt` upload.
- Confirmed-job later-message path reuses the reply diff.
- Desktop review layout keeps the reply panel and out-of-scope section from covering audit edits.
