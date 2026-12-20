# Shikhar Gupta — UI/UX & Interactive Features · SH1 pack

Locked design system so Keshav can build K1–K3 without waiting on visuals.

**Palette:** [Color Hunt](https://colorhunt.co/palette/f4f2f21d2128215e61ff9e20) — paper `#F4F2F2`, ink `#1D2128`, teal `#215E61` (Confirmed), amber `#FF9E20` (Unclear).

**Open [`preview.html`](preview.html) in a browser.** Toggle light/dark, click cards and marks, copy both templates, resize to 375px for tabs.

## Files

| File | SH1 item | Used by |
|---|---|---|
| [`tokens.css`](tokens.css) | SH1a tokens + badge/mark/tag classes | Keshav |
| [`01-design-tokens.md`](01-design-tokens.md) | SH1a AA contrast evidence | Keshav, Adhiraj |
| [`02-status-badge-system.md`](02-status-badge-system.md) | SH1b badges, group headers, quotes, edited tag | Keshav |
| [`03-highlight-interaction.md`](03-highlight-interaction.md) | SH1c bidirectional highlight spec | Keshav |
| [`04-copy-templates.md`](04-copy-templates.md) | SH1d WhatsApp / Copy Brief / empty-error strings | Keshav |
| [`05-accessibility-spec.md`](05-accessibility-spec.md) | SH2a script (deployed build, 21–22 Dec) | Adhiraj |
| [`06-visual-identity-pdf.md`](06-visual-identity-pdf.md) | PDF legend identical to the app | Akash |
| [`preview.html`](preview.html) | Live specimen: 6-item outsider test, both themes, copy, mobile tabs | Everyone |
| [`status-badge-and-highlight-demo.html`](status-badge-and-highlight-demo.html) | Original SH1 badge + highlight lab, reconciled to this pack | Keshav |

## Handoff rules

1. Colour + icon + text, always: `✓ Confirmed` / `⚠ Unclear` / `? Missing` / `? Unverified`.
2. Quotes stay visible beside Confirmed and Unclear items.
3. `To be confirmed` is calm Missing styling, never an error.
4. `Edited by user` is a tag, distinct from quote evidence.
5. Vague lexicon locked with Mayank: `modern, simple, fast, quickly, ASAP, soon, premium, basic, good, nice, professional, just a small`.
6. Focus is always visible in both themes.

## Acceptance (specimen)

- [x] SH1a tokens published; AA ratios recorded for both themes
- [x] SH1b group headers `Confirmed (n)` / `Unclear (n)` / `Missing — To be confirmed (n)`; quotes visible
- [x] SH1c highlight table specified; preview implements both directions, duplicate quotes, missing pulse, mobile tabs
- [x] SH1d copy and empty/error strings locked
- [ ] SH2a signed on the deployed build with Adhiraj
- [ ] WhatsApp + email paste verified on a real client after Keshav wires copy

Keshav: import `tokens.css`, follow `02` / `03` / `04`. Do not invent status names or colours.
