# 02 · Status Badge System

Statuses are the product. The badge system must be readable in 5 seconds by someone who has never seen BriefReady.

## The three badges (never colour alone)

| Status | Icon | Label | Colours (light) | Colours (dark) | Meaning |
|---|---|---|---|---|---|
| `confirmed` | ✓ | Confirmed | `#FFFFFF` on `#1B6B50` | `#F5F8FA` on `#1B6B50` | Exact quote found verbatim in the request |
| `unclear` | ⚠ | Unclear | `#1E3A5F` on `#E8B84B` | `#1E3A5F` on `#E8B84B` | Words exist, but vague/subjective — client must clarify |
| `missing` / `unverified` | ? | Missing · Unverified | `#1E3A5F` on `#DCE6EF` | `#B9CCE0` on `#162C47` | Not stated, or quote failed verification → “To be confirmed” |

Badge anatomy: pill, 12.5px/700, icon + label, `2px 10px` padding. Icon is decorative (`aria-hidden`) — the text carries the meaning for screen readers.

## Group headers (Audit view)

```text
✓  CONFIRMED (3)                      ← counts always shown
⚠  UNCLEAR (2)
?  MISSING — TO BE CONFIRMED (4)
```
Headers are 12.5px sans caps, muted ink, with the status icon. Order is always Confirmed → Unclear → Missing. Empty groups show a quiet `None.` line (never hide the group — absence of Missing is good news the user should see).

## Item card anatomy

```text
┌────────────────────────────────────────────────────────────┐
│ Pages / screens                              [✓ Confirmed] │
│ 5 pages                                                    │
│ ▍“Quote found in request: 5-page site”        ← serif     │
│ Client review: [confirmed ▾]  [note…          ]            │
└────────────────────────────────────────────────────────────┘
   field (700)        value          exhibit (serif italic, left signal bar)
```

- **Confirmed/Unclear cards** show the exhibit block: left 3px signal bar + `Quote found in request: “…”` (confirmed) or the same pattern for unclear. If a quote *failed* verification, the bar turns danger-red and the line reads `Quote not found in request: “…” — needs review` — the failed quote stays visible for honesty, never silently dropped.
- **Missing/Unverified cards** show value `To be confirmed` and **no exhibit** (there is nothing to exhibit — that absence is the point).
- **“Edited by user” tag:** small primary pill after the field name, shown only after an inline edit. It marks *human* authorship and visually outranks the quote evidence — an edited confirmed item must never look like a client quote.

## Colour rules

- Signal colours appear **only** on: badges, group icons, mark underlines/backgrounds, exhibit bars. Nowhere else (not buttons, not headers, not decoration).
- `To be confirmed` is always slate/missing colours — never red. Red (`--danger`) is reserved for blocking errors (failed submissions, quote-not-found notes).
- Greyscale test must pass: icons + labels alone distinguish all three states.

## Don'ts

- ❌ Colour-only status (no icon/text) — fails accessibility and printing
- ❌ Tooltip-hidden quotes — evidence must be visible, not discoverable
- ❌ Inventing a 4th status colour for “edited” — edited is a tag, not a status
- ❌ Reordering groups or hiding empty groups
