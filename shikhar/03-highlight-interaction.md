# 03 · Bidirectional Highlighting — Interaction Spec

The Evidence Lens: original request (left) ⇄ extracted items (right), linked both ways. Keshav implements; Shikhar QA's against this spec on the built UI.

## Mark styles

| Mark | Style | Meaning |
|---|---|---|
| Confirmed quote | Solid 2px underline + confirmed-bg wash | These exact words support the item |
| Vague phrase | Dashed 2px underline + unclear-bg wash | Subjective wording flagged for clarification |
| Active mark | + 2px primary outline | Currently selected item's quote |

Marks are real `<button>` elements (focusable, Enter/Space = activate) inside the source text — not spans with click handlers.

## Interaction table (implement verbatim)

| Trigger | Result |
|---|---|
| Click / tap item card (right) | Its quote `<mark>` activates (left); left panel scrolls mark to centre; card gains active border |
| Click / tap a `<mark>` (left) | Corresponding card activates + scrolls into view (right); mark gets active outline |
| Hover / keyboard-focus card | Subtle peek: its mark shows active outline only (no scroll) |
| Tab to a `<mark>`, press Enter/Space | Same as click — card activates + scrolls |
| Click a **Missing** card | No mark exists: card activates, left panel shows a brief pulse on the source heading “Not mentioned in request” — absence of highlight is the signal |
| Quote occurs **2+ times** | Highlight **all** occurrences; first becomes active on selection (deterministic — never random) |
| Mobile (<900px) | Tabs `Original \| Brief & Audit`; selecting a card/mark switches to the other tab with the target focused |

## Correctness constraints (from Mayank's engine — non-negotiable)

1. Highlight offsets must come from the **same normalisation** the verifier uses (case/whitespace/curly-quote-insensitive search mapped back to original indices). If verification matched it, highlighting must find it — divergence is a P0 defect.
2. Overlapping marks: confirmed wins over vague at the same span (a quote that supports a confirmed item is not *also* flagged vague there).
3. Vague marks come from the lexicon scan (modern, simple, quickly, fast, ASAP, soon, premium, basic, professional, “just a small”) — pending Mayank's final list confirmation.

## State diagram

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Peek: hover/focus card or mark
    Peek --> Idle: hover/focus leaves
    Peek --> Active: click / Enter / Space
    Idle --> Active: click / Enter / Space
    Active --> Active: select another item (previous deactivates)
    Active --> Idle: click empty source area / analyze another
```

## Acceptance (Shikhar signs off)

- [ ] Both directions work with mouse, touch, and keyboard only
- [ ] Duplicate-quote sample highlights every occurrence, activates the first
- [ ] Missing-item click produces the “not mentioned” pulse, never a wrong highlight
- [ ] Mobile tab switch lands with the target element focused and visible
- [ ] `prefers-reduced-motion`: scroll is instant, no smooth animation
