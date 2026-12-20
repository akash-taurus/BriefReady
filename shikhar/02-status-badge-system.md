# 02 · Status Badge System — SH1b

Statuses are the product. A first-time viewer must sort six sample items in under 60 seconds.

## Badges — colour + icon + text, always

| Status | Icon | Label (`STATUS_LABELS`) | Light | Dark | Meaning |
|---|---|---|---|---|---|
| `confirmed` | ✓ | Confirmed | paper `#F4F2F2` on teal `#215E61` | paper `#F4F2F2` on teal `#215E61` | Exact quote found verbatim |
| `unclear` | ⚠ | Unclear | ink `#1D2128` on amber `#FF9E20` | ink `#1D2128` on amber `#FF9E20` | Words exist, meaning is vague |
| `missing` | ? | Missing | ink `#1D2128` on `#DFDDDE` | `#C5C4C6` on `#2F3339` | Field not stated → “To be confirmed” |
| `unverified` | ? | Unverified | same as Missing | same as Missing | Quote failed verification → “To be confirmed” |

Anatomy: pill, 12.5px/700, icon + label. Icon is decorative (`aria-hidden="true"`). The visible text carries the meaning.

`To be confirmed` is a calm Missing visual. It is never red, never an error.

## Group headers (Audit view) — exact strings

```text
Confirmed (n)
Unclear (n)
Missing — To be confirmed (n)
```

Order is always Confirmed → Unclear → Missing. Counts always shown. Empty groups stay visible with a quiet `None.` line so “nothing missing” is readable good news.

`unverified` items render inside the Missing group, with badge text `Unverified`.

## Item card anatomy

```text
Pages                                          [✓ Confirmed]
5-page site
▍ Quote found in request: “5-page site”

Timeline wording                               [⚠ Unclear]
quickly
▍ Quote found in request: “quickly”

Deadline                    [Edited by user]   [? Missing]
To be confirmed
```

Rules:

- Confirmed and Unclear cards always show the quote beside the item. Evidence is never tooltip-only.
- Missing / Unverified cards show `To be confirmed` and no quote. Absence is the signal.
- If a proposed quote failed verification, keep it visible as `Quote not found in request: “…”` in `--danger`, and the item stays Unverified / To be confirmed.
- **Edited by user** is an amber-wash tag after the field name. It is not a fourth status. Editing never silently keeps the card looking like a client quote; the original quote stays visible if it still exists.

## Colour rules

- Signal colours: badges, group markers, mark underlines/washes, exhibit bars. Not buttons, not decoration.
- Greyscale test must pass: icon + label alone distinguish every state.

## Outsider test fixture (six items)

Use the sample in `preview.html`:

1. Pages — `5-page site` — Confirmed  
2. Feature — `contact form` — Confirmed (quote appears twice)  
3. Design style — `modern` — Unclear  
4. Timeline wording — `quickly` — Unclear  
5. Deadline — `To be confirmed` — Missing  
6. Budget — `To be confirmed` — Missing  

Pass: a first-time viewer names each status correctly in under 60 seconds, including in greyscale.

## Don'ts

- Colour-only status
- Tooltip-hidden quotes
- A fourth colour for “edited”
- Treating “To be confirmed” as an error
- Hiding empty groups
