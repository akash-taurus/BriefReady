# 05 · Accessibility Spec — SH2a checklist

SH2a signs off on the **deployed** build with Adhiraj (21–22 Dec). This file is the script. The specimen in `preview.html` already meets the rules below so Keshav can build against them.

## Pass/fail rules

- Badge text/surfaces ≥ 4.5:1 in both themes (see `01-design-tokens.md`).
- Status = colour + icon + text. Greyscale still sorts all items.
- `--faint` is never used for text that matters.
- Focus: 2px `--accent-strong` + 2px offset on every interactive element. Never `outline: none` without a replacement.
- Keyboard path: paste → Analyze → marks/cards → Audit/Editable → Copy. No traps.
- Marks are focusable `<mark>` elements; Enter/Space activates.
- Inputs have visible labels. Errors use `role="alert"`. Processing uses `aria-live="polite"`.
- Group headers are headings with counts.
- `prefers-reduced-motion`: instant scroll, no pulse animation.
- 200% zoom stacks rather than clipping.

## Adhiraj script (deployed URL)

```text
A1  Contrast: 3 badge pairs + body text, light AND dark
A2  Greyscale: sort 6 items correctly
A3  Keyboard-only core flow; focus visible at every stop
A4  Screen reader: statuses announced as text; marks labelled; errors alerted
A5  Zoom 200%: no clipped controls
A6  Reduced motion: selection jumps, no animation
Sign-off:  [ ] A1  [ ] A2  [ ] A3  [ ] A4  [ ] A5  [ ] A6    Date: ______  Initials: ______
```

SH2a cannot be signed until Gate 2 is live. Specimen evidence lives in `preview.html`.
