# 03 — Shikhar Gupta · UI/UX & Interactive Features — Execution Pack

**Round 2 outcome:** Locked design system + interaction spec **19 Dec** so Keshav never blocks on visuals; a11y-verified UI **22 Dec**.
**You own:** SH1 + `StatusBadge` spec/tokens, highlight spec, copy templates, PDF design. **You don't own:** logic (M1/S1) or page plumbing (K2).

## First Actions (19 Dec — unblock Keshav same day)

- [ ] Publish tokens (light+dark): `--confirmed`, `--unclear`, `--missing` surfaces/text/borders; type scale; radii
- [ ] Spec `StatusBadge`: **colour + icon + text always** (✓ Confirmed / ⚠ Unclear / ? Missing-Unverified); “Edited by user” tag style distinct from quote evidence
- [ ] Paste exact WhatsApp template + Copy Brief template into shared doc for Keshav (below)

## Task Sequence

| ID | Deliver | Acceptance test |
|----|---------|-----------------|
| SH1a | Tokens pass WCAG AA both themes (checker, not eyeball) for badge text/surfaces | Contrast ratios recorded; amber/green distinguishable without hue (icon+word) |
| SH1b | Badge/grouping spec: headers `Confirmed (n)`, `Unclear (n)`, `Missing — To be confirmed (n)`; quote **always visible beside** Confirmed item (no tooltip-only) | Outsider test: reads status of 6 items correctly in <60s |
| SH1c | Highlight interaction spec table (right) — Keshav implements; you QA on build | Both-directions test passes desktop; mobile tab behaviour signed off |
| SH1d | Empty/error copy locked: too-short prompt, retry banner, **“No open questions — ready to confirm scope.”**, edited-tag wording | All states string-reviewed; none blank/technical |
| SH2a (21–22 Dec) | A11y pass with Adhiraj on deployed build: labels, focus-visible, keyboard path, AA re-check in-app | Checklist signed; defects filed with severity |

## Highlight Interaction Spec (hand to Keshav verbatim)

| Trigger | Result |
|---------|--------|
| Click/focus item (right) | Quote `<mark>` activates left; left scrolls it to centre; item active ring |
| Click `<mark>` (left) | Mirror: item activates + scrolls right |
| Hover/focus item | Subtle peek highlight only |
| Quote occurs 2× in text | Highlight **all** matches, activate first (deterministic — spec it, don't improvise) |
| Missing item (no quote) | No left highlight; clicking scrolls to audit top / pulses “To be confirmed” — absence is the signal |
| Mobile | Tabs; selecting item may switch to Audit tab with item focused |

## Copy Templates (exact strings — Keshav renders)

```text
WhatsApp/Email questions:
Hi! Quick questions before we start:
1. <prioritised question>
2. …
(plain text, numbered, no markdown tables/bold that breaks WhatsApp)

Copy Brief: title + Original request + Confirmed (with quotes) + Unclear + To be confirmed + Deliverables checklist + Edited-by-user tags preserved.
```

## Dependencies

- **Gets from:** Mayank vague lexicon (which terms render flagged) — confirm list 19 Dec.
- **Gives to:** Keshav (SH1 blocks polished K2; K1 shell can proceed on defaults), Adhiraj (a11y criteria), Akash (PDF visual system).

## If Behind

Cut: peek-hover highlight, PDF flourishes. **Never cut:** badge icon+text rule, visible quotes, focus visibility, AA contrast, no-gap empty state.

## Definition of Done

- [ ] SH1 delivered 19 Dec (K4 never waited on you)
- [ ] Outsider/status-read test + keyboard-only + light/dark AA evidenced on deployed build
- [ ] Copy outputs pasted into WhatsApp + email personally verified clean
- [ ] Updated PDF uses identical status legend/pipeline as app

**Do not:** colour-only meaning · tooltip-hidden evidence · markdown-heavy copy output · treat “To be confirmed” as an error visual.

## Round 3 work (Shikhar Gupta)

Recorded in [`../docs/ROUND3_CONTRIBUTIONS.md`](../docs/ROUND3_CONTRIBUTIONS.md).

- Locked reply, diff, job, conflict, and sign-off copy.
- Specified status chips as colour + icon + text.
- Specified Markdown / print sign-off layout, including the out-of-scope section.
