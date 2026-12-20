# 03 · Bidirectional Highlighting — SH1c

Keshav implements this table verbatim. Shikhar QAs it on the built UI.

Marks are real `<mark>` elements in the source text. Each mark is keyboard-reachable (`tabindex="0"`) and activated with click, tap, Enter, or Space. Do not replace the client’s words with chrome buttons.

## Mark styles

| Mark | Style | Meaning |
|---|---|---|
| Confirmed quote | Pale teal wash + solid underline | These exact words support the item |
| Vague phrase | Pale amber wash + dashed underline | Subjective wording |
| Peek | 2px outline, no scroll | Hover / keyboard focus |
| Active | 2px outline + stronger presence | Currently selected item |

## Interaction table (implement verbatim)

| Trigger | Result |
|---|---|
| Click / focus item (right) | Quote `<mark>` activates left; left scrolls it to centre (`scrollIntoView({block:'center'})`); item gets active ring |
| Click `<mark>` (left) | Mirror: matching item activates and scrolls right |
| Hover / focus item | Subtle peek highlight only — no scroll |
| Quote occurs 2× in text | Highlight **all** matches; activate the **first** (deterministic) |
| Missing item (no quote) | No left highlight; clicking pulses “To be confirmed” on the card. Absence is the signal |
| Mobile | Tabs `Original \| Brief & Audit`; selecting an item may switch tabs and focuses the target |

## Correctness constraints

1. Highlight offsets use the same `normalize()` Mayank exports. If verification matched a quote, highlighting must find it.
2. Overlap: a confirmed quote wins over a vague mark on the same span.
3. Vague marks come from Mayank’s locked lexicon (word-boundary): `modern, simple, fast, quickly, ASAP, soon, premium, basic, good, nice, professional, just a small`.

## Acceptance

- [ ] Both directions work with mouse, touch, and keyboard
- [ ] Duplicate-quote sample highlights every occurrence and activates the first
- [ ] Missing-item click pulses “To be confirmed” and never highlights the wrong span
- [ ] Mobile tab switch lands with the target focused and visible
- [ ] `prefers-reduced-motion`: scroll jumps, no smooth animation
