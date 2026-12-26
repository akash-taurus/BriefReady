# Reply Re-analysis Diffing — Round 3 Design Note (M1d)

**Owner:** Mayank Kumar Chauhan (Verification & Core Logic) · **Status:** Implemented in `diffBrief()` for Round 3. Live Pass still requires the deployed URL. Listed as a Round 3 improvement in the submission packet; nothing in the Round 2 UI claimed it existed.

## Goal

Paste the client's follow-up reply; re-run extraction + verification; transition answered items **Missing → Confirmed** (and Unclear → Confirmed where the reply resolves the wording), producing a diff summary the user can trust because every new Confirmed item is quote-verified against the *reply* text.

## Matching

- Match re-extracted items to existing brief items by stable `id` first, then by normalized `field` (the `id` survives within a draft; field is the cross-session fallback). An `id` match is accepted only when the fields are compatible, so a fresh reply extract that reuses `item-1` cannot overwrite a different field.
- Fields edited by the user (`editedByUser === true`) are **never overwritten silently**: if the reply contradicts an edited value, surface a conflict row ("You set X to …; client reply says …") and let the user choose.

## Transitions (fail-closed, same verify() engine)

| Before | Reply says | After |
|---|---|---|
| Missing / To be confirmed | Explicit value with verbatim quote in reply | **Confirmed** (quote from reply shown beside item) |
| Missing | Vague wording only | **Unclear** + follow-up question |
| Unclear | Concrete clarification with quote | **Confirmed** |
| Confirmed | Reply restates same fact | Confirmed (quote may update to reply wording) |
| Confirmed | Contradictory value | **Unclear** + conflict note (never silently swapped) |
| Edited by user | Anything | Unchanged, flagged if contradicted (user decides) |

## Diff summary (UI)

```text
3 answered · 1 clarified · 1 conflict · 2 still open
✓ Deadline: To be confirmed → 30 June (quote: "deadline is 30 June")
⚠ Budget: you set ₹60,000 — client reply says ₹50,000 (choose)
? Content owner: still open
```

## Implementation sketch (Round 3)

1. `POST /api/extract` unchanged — run extraction on the reply text alone.
2. `verify(replyExtraction, replyText)` produces verified reply items (quotes checked against the reply, R1–R5).
3. `diffBrief(existingItems, replyItems)` in `lib/verification.ts` (pure, unit-tested like `verify`): match by id → normalized field; apply transition table; preserve `editedByUser` items verbatim except conflict flagging.
4. UI: paste-reply panel + diff summary list + per-conflict choice; accepted state persists via existing `localStorage` draft shape (no schema change — `BriefItem` already carries `editedByUser`).

## Acceptance criteria (Round 3)

- [ ] Answered Missing items flip to Confirmed only with a verbatim reply quote (hallucinated reply quotes downgrade, R2/R3)
- [ ] `editedByUser` values are never overwritten; conflicts are surfaced, not resolved silently
- [ ] Diff summary counts match item transitions exactly
- [ ] Existing suites (44 node + 30 Vitest) stay green; new diff cases added for each transition row above
