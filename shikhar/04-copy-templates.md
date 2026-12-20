# 04 · Copy Templates & Microcopy

Every string the user can copy is specified here verbatim. Tone rules: plain, warm, no PM jargon, no markdown that breaks WhatsApp. Keshav renders these exactly; placeholders in `<…>`.

## 1 · Copy for WhatsApp / Email (questions only)

```text
Hi! Quick questions before we start:
1. <prioritised question 1>
2. <prioritised question 2>
3. <prioritised question 3>
```

- Plain text, numbered, one question per line. No bold/italics/tables (WhatsApp mangles them).
- Order: gaps by priority (High → Medium → Low), then vague-word clarifications. Same order as the on-screen list — users copy what they see.
- **Zero-gap variant:**
  ```text
  Hi! Thanks for the details — I have no open questions from my side. Ready to confirm scope.
  ```

## 2 · Copy Brief (full brief — separate button, never merged with #1)

```text
Project brief — Draft. Requires client review.

Original request:
<verbatim client text>

Confirmed (quote found in request):
• <field>: <value> — “<exact quote>”

Unclear (needs your confirmation):
• <field>: <value> — “<exact quote>”

To be confirmed:
• <field>: To be confirmed

Deliverables checklist:
- [ ] <item>

Questions for client:
1. <question>
```

- “Edited by user” tags are preserved inline on edited lines: `• Pages: 6 [Edited by user]`.
- The `Draft. Requires client review.` line is the first line, always.

## 3 · Top-3 box (“Ask these first”, left panel)

Same question strings as #1, first three only, above the Copy button. If zero gaps: `No open questions — ready to confirm scope.`

## 4 · Processing & state microcopy (exact strings)

| State | String |
|---|---|
| Step 1 | `Extracting scope items…` |
| Step 2 | `Verifying quotes against the source text…` |
| Too short (blocks submit, no API call) | `Please paste a little more detail (at least a sentence or two) — then analyze.` |
| Too long | `That message is very long for this demo (10,000 character limit). Please trim it.` |
| API failure banner | `We couldn't analyze that just now. Your message is safe above — check your connection and retry.` |
| No open questions (button state) | `No open questions — ready to confirm scope.` |
| Unresolved field placeholder | `To be confirmed` |
| Edited tag | `Edited by user` |
| Sample result label | `Sample output, not a live AI analysis.` |
| Persistent banner | `Draft — requires client review.` |
| Copied feedback (1.6s) | `Copied ✓` |

## 5 · Per-question consequence line (shown under each gap question in UI, not in the WhatsApp copy)

Format: `[High] Possible consequence: <consequence>` — e.g. *“Possible consequence: Without a fixed date, scheduling (and any rush fee) stays unclear.”* The word **Possible** is mandatory: consequences are our inference, stated as possibility, never as client fact.

## Don'ts

- ❌ Markdown tables/bold in WhatsApp output
- ❌ Jargon: “requirements elicitation”, “scope validation”, “deliverables alignment” → use: questions, confirmed, to be confirmed
- ❌ Alarmist error copy for normal states (missing info is not an error)
- ❌ Hiding the draft disclaimer anywhere in copied output
