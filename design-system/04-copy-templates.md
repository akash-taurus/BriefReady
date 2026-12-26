# 04 · Copy Templates & Microcopy — SH1d

Keshav renders these strings exactly. Placeholders stay in `<…>` until filled. WhatsApp/email output is plain text: numbered, no markdown tables, no bold.

## 1 · Copy for WhatsApp / Email

```text
Hi! Quick questions before we start:
1. <prioritised question>
2. …
```

Zero open questions:

```text
No open questions — ready to confirm scope.
```

## 2 · Copy Brief (separate button)

```text
Project brief — Draft. Requires client review.

Original request:
<verbatim client text>

Confirmed:
• <field>: <value> — “<exact quote>”

Unclear:
• <field>: <value> — “<exact quote>”

To be confirmed:
• <field>: To be confirmed

Deliverables checklist:
- [ ] <item>
```

Edited lines keep the tag: `• Pages: 6 [Edited by user]`.

## 3 · Round 3 locked strings

See [`07-round3-reply-jobs-signoff.md`](07-round3-reply-jobs-signoff.md). Diff counts must match Mayank's `ReplyDiff` fields. Do not invent a fifth status name.

## 3 · Locked UI strings

| State | Exact string |
|---|---|
| Too short (no API call) | `Please paste a little more detail (at least a sentence or two) — then analyze.` |
| Too long | `That message is too long. Please trim it and try again.` |
| Retry banner (textarea text preserved) | `We couldn't analyze that just now. Your message is still here — retry when you are ready.` |
| Processing step 1 | `Extracting…` |
| Processing step 2 | `Verifying…` |
| Unresolved value | `To be confirmed` |
| Edited tag | `Edited by user` |
| No open questions | `No open questions — ready to confirm scope.` |
| Copied feedback | `Copied` |
| Missing pulse | `To be confirmed` |

None of these strings is blank or technical. Missing information is not phrased as failure.

## Don'ts

- Markdown-heavy copy output
- Alarmist error styling for Missing
- Merging Copy Brief and Copy for WhatsApp/Email into one button
