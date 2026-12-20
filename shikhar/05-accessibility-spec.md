# 05 · Accessibility Spec (WCAG AA)

Adhiraj executes the test script at the bottom against the deployed build. All criteria below are pass/fail.

## Colour & contrast

- Every text pair in `01-design-tokens.md` ≥ **4.5:1** in both themes (computed evidence included there).
- **Never colour alone:** status = colour + icon + text. Greyscale screenshot test must still sort all items correctly.
- `--faint` is **non-text only**. If a string matters, it uses `--ink` or `--muted`.
- Focus indicator: 2px `var(--primary)` outline + 2px offset, visible on every interactive element in both themes (never `outline: none` without replacement).

## Keyboard

- Full core flow completable keyboard-only: paste → Analyze → Tab through marks/cards → switch Audit/Editable → Copy buttons → sign-off.
- Marks are `<button>`s: Tab reaches them, Enter/Space activates (see `03-highlight-interaction.md`).
- Tab order follows visual order; no positive `tabindex` values; no keyboard traps (mobile tab switch moves focus to the panel heading, doesn't trap it).
- Visible focus at every stop — test with keyboard only, mouse unplugged.

## Semantics & labels

- Every input has a visible `<label>` (checklist add-field, review note, client name).
- Status badges: icon `aria-hidden="true"`, text carries meaning (`✓ Confirmed` reads correctly aloud).
- Marks: `aria-label="<field>: <value> (<status>) — activate to focus item"`.
- Group headings are real headings (`<h3>`) with counts — screen-reader users get the same scan structure sighted users get.
- Processing state uses `aria-live="polite"`; errors use `role="alert"`; copied feedback is announced, not just visual.
- Landmarks: `header` / `main` / `section[aria-labelledby]` / `footer`.

## Touch & motion

- Interactive targets ≥ 44×44px where layout allows (badges inside cards are display-only; all buttons/selects/inputs meet target size).
- `prefers-reduced-motion`: smooth scrolling disabled (instant jump), highlight pulse removed.
- Text remains usable at 200% browser zoom: layout stacks (mobile rules) rather than clipping.

## Test script for Adhiraj (sign-off)

```text
A1  Contrast: spot-check 3 badge pairs + body text in light AND dark (checker screenshots)
A2  Greyscale: desaturate a screenshot — still sort 6 items correctly?
A3  Keyboard-only: complete paste→analyze→highlight→edit→copy with no mouse; focus visible throughout
A4  Screen-reader pass (NVDA/VoiceOver quick): statuses announced as text, marks labelled, errors alerted
A5  Zoom 200%: no clipped controls, mobile stack engages cleanly
A6  Reduced motion: OS setting on → selection jumps instantly, no animation
Sign-off:  [ ] A1  [ ] A2  [ ] A3  [ ] A4  [ ] A5  [ ] A6    Date: ______  Initials: ______
```
