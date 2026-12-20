# Shikhar Gupta — UI/UX & Interactive Features · Round 2 Pack

**Concept: “Paper & Signal.”** The client's words are paper — quoted in serif, treated as exhibits. The system speaks in calm sans labels. Colour is used for **one job only: signal** (status). Everything else stays quiet so the signal is unmistakable. Palette: navy `#1E3A5F`, emerald `#1B6B50`, terracotta `#C85A32`, gold `#E8B84B` (AA-verified in `01-design-tokens.md`; candidates in `07-palette-lab.md`).

> Open **`preview.html`** in a browser to see every token, badge, highlight and card in light + dark. Keshav: paste **`tokens.css`** into the Next.js app and build to the specs below — no design decisions left open.

## Files

| File | What it is | Used by |
|---|---|---|
| [`preview.html`](preview.html) | Live visual specimen (open in browser, toggle dark) | Everyone — the reference |
| [`status-badge-and-highlight-demo.html`](status-badge-and-highlight-demo.html) | Shikhar's original SH1 demo (self-contained; badges + two-way highlight + live contrast table), reconciled to PDF labels + navy tokens | Keshav (interaction patterns) |
| [`tokens.css`](tokens.css) | Ready-to-paste CSS variables + badge/mark/button classes | Keshav |
| [`01-design-tokens.md`](01-design-tokens.md) | Palette (AA-verified ratios), type, spacing, radius, focus | Keshav, Adhiraj |
| [`02-status-badge-system.md`](02-status-badge-system.md) | Badge anatomy, group headers, item-card anatomy, “Edited by user” | Keshav |
| [`03-highlight-interaction.md`](03-highlight-interaction.md) | Bidirectional highlighting spec incl. keyboard/mobile/edge cases | Keshav |
| [`04-copy-templates.md`](04-copy-templates.md) | Exact WhatsApp/Copy Brief strings + every empty/error/processing line | Keshav |
| [`05-accessibility-spec.md`](05-accessibility-spec.md) | WCAG AA checklist + keyboard-only test script for Adhiraj | Adhiraj, Keshav |
| [`06-visual-identity-pdf.md`](06-visual-identity-pdf.md) | Brand direction (wordmark only), PDF/deck system | Akash (PDF), Shikhar |
| [`07-palette-lab.md`](07-palette-lab.md) | Three candidate palettes tried in preview (Navy/Emerald · Cobalt/Forest · Claret/Teal) + verdict | Akash (pick winner) |

## Handoff rules (decided — don't re-litigate in build)

1. **Colour + icon + text, always.** No status is ever conveyed by colour alone.
2. **The quote is always visible** beside a Confirmed item. Never hidden in a tooltip.
3. **Client words in serif italic; system labels in sans caps.** The typography itself separates evidence from interpretation.
4. **`To be confirmed` is a calm, normal state** — slate, never red/alarm.
5. **User edits are tagged “Edited by user”** and visually distinct from client quotes. Editing a value never silently keeps quote evidence.
6. **Focus is always visible** (2px primary outline, 2px offset) in both themes.

## Acceptance tests (Shikhar signs off on the built UI)

- [ ] **5-second status read:** a first-time viewer correctly sorts 6 sample items into Confirmed/Unclear/Missing
- [ ] **Keyboard-only run:** Tab through input → analyze → audit items → highlights → copy buttons; focus ring visible at every stop
- [ ] **Grey-scale test:** screenshot in greyscale — statuses still distinguishable by icon+text
- [ ] **WhatsApp paste test:** Copy-for-WhatsApp output pasted into WhatsApp + email renders as a clean numbered list
- [ ] **Both-theme check:** light + dark screenshots pass the contrast table in `01-design-tokens.md`

## Dependencies

- **From Mayank:** final vague-term lexicon (which phrases render amber-dashed) — spec assumes: modern, simple, quickly, fast, ASAP, soon, premium, basic, professional, “just a small”
- **To Keshav:** this folder. Blocked work: polished K2 components
- **To Adhiraj:** `05-accessibility-spec.md` is his test script; contrast table is his evidence
- **To Akash:** `06-visual-identity-pdf.md` for the updated submission PDF
