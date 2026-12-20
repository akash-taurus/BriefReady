# 01 · Design Tokens — SH1a

**Owner:** Shikhar Gupta · UI/UX  
**Locked for Keshav:** 20 Dec 2026 · consume `tokens.css`, do not invent a second palette.

**Source palette:** [Color Hunt · `#F4F2F2` `#1D2128` `#215E61` `#FF9E20`](https://colorhunt.co/palette/f4f2f21d2128215e61ff9e20)

| Swatch | Hex | Role |
|---|---|---|
| Paper | `#F4F2F2` | Page cards, confirmed badge text, dark ink |
| Ink | `#1D2128` | Light text, light buttons, dark page |
| Teal | `#215E61` | Confirmed |
| Amber | `#FF9E20` | Unclear |

Supporting hues from Color Hunt, used only where the four-swatch set has no error colour:

- Danger light: `#A82020` from [`#6C1A1A #A82020 #F8E0A4 #31AAA9`](https://colorhunt.co/palette/6c1a1aa82020f8e0a431aaa9)
- Danger dark: `#FFC2B4` from [`#9DBEB8 #FFC2B4 #FF8882 #194350`](https://colorhunt.co/palette/9dbeb8ffc2b4ff8882194350)

Tints and shades below are mixes of those Color Hunt hexes so surfaces, borders, and dark panels stay in family. Teal = Confirmed. Amber = Unclear. Warm gray = Missing / Unverified. Signal colours appear only on status: badges, marks, exhibit bars. Buttons stay ink/paper.

Role-pack token names (required):

| Role token | Light | Dark | Meaning |
|---|---|---|---|
| `--confirmed` | `#215E61` | `#215E61` | Confirmed signal |
| `--unclear` | `#FF9E20` | `#FF9E20` | Unclear signal |
| `--missing` | `#DFDDDE` | `#2F3339` | Missing / Unverified surface |

Full surfaces, text, and borders live in `tokens.css` as `--*-text`, `--*-surface`, `--*-border`.

## Colour — Light

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#E7E5E6` | Page |
| `--panel` | `#F4F2F2` | Cards / panels |
| `--soft` | `#E3E1E2` | Source well, chips |
| `--ink` | `#1D2128` | Primary text |
| `--muted` | `#626469` | Secondary text |
| `--faint` | `#939497` | Non-text only |
| `--line` / `--line-strong` | `#D2D1D2` / `#B8B7B9` | Dividers / control borders |
| `--primary` / `--on-primary` | `#1D2128` / `#F4F2F2` | Buttons |
| `--accent-strong` | `#1D2128` | Focus ring, edited-tag text |
| `--primary-soft` | `#F7DAB7` | “Edited by user” fill |
| `--confirmed-text` / `--confirmed-surface` / `--confirmed-border` / `--confirmed-mark-bg` | `#F4F2F2` / `#215E61` / `#215E61` / `#CED7D8` | ✓ Confirmed |
| `--unclear-text` / `--unclear-surface` / `--unclear-border` / `--unclear-mark-bg` | `#1D2128` / `#FF9E20` / `#FF9E20` / `#F6E0C4` | ⚠ Unclear |
| `--missing-text` / `--missing-surface` / `--missing-border` | `#1D2128` / `#DFDDDE` / `#B4B3B5` | ? Missing · Unverified |
| `--danger` | `#A82020` | Blocking errors only |

## Colour — Dark

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#1D2128` | Page |
| `--panel` | `#34373E` | Cards |
| `--soft` | `#41454A` | Wells |
| `--ink` | `#F4F2F2` | Primary text |
| `--muted` | `#B8B7B9` | Secondary text |
| `--faint` | `#8D8E91` | Non-text only |
| `--line` / `--line-strong` | `#4F5257` / `#6A6C71` | Dividers |
| `--primary` / `--on-primary` | `#F4F2F2` / `#1D2128` | Buttons |
| `--accent-strong` | `#F4F2F2` | Focus ring |
| `--primary-soft` | `#5C4426` | Edited-tag fill |
| Confirmed badge | `#F4F2F2` on `#215E61`, border `#497B7D`, mark `#20494D` | ✓ |
| Unclear badge | `#1D2128` on `#FF9E20`, mark `#735125` | ⚠ |
| Missing badge | `#C5C4C6` on `#2F3339`, border `#6A6C71` | ? |
| `--danger` | `#FFC2B4` | Blocking errors |

## Contrast evidence (computed, WCAG relative luminance)

Checker, not eyeball. AA normal text requires ≥ 4.5:1. Reproduce with the hex pairs below.

| Pair | Ratio | AA |
|---|---|---|
| Light ink on panel | 14.48 | Pass |
| Light ink on bg | 12.88 | Pass |
| Light muted on panel | 5.31 | Pass |
| Light muted on bg | 4.72 | Pass |
| Light muted on soft | 4.55 | Pass |
| Light paper on ink primary | 14.48 | Pass |
| Light Confirmed badge (paper / teal) | 6.63 | Pass |
| Light Unclear badge (ink / amber) | 7.82 | Pass |
| Light Missing badge (ink / warm gray) | 11.95 | Pass |
| Light edited tag (ink / amber wash) | 12.05 | Pass |
| Light ink on confirmed mark wash | 11.02 | Pass |
| Light ink on vague mark wash | 12.59 | Pass |
| Light danger on panel | 6.51 | Pass |
| Dark ink on bg | 14.48 | Pass |
| Dark ink on panel | 10.69 | Pass |
| Dark muted on bg | 8.08 | Pass |
| Dark muted on panel | 5.97 | Pass |
| Dark muted on soft | 4.83 | Pass |
| Dark ink on paper primary | 14.48 | Pass |
| Dark Confirmed badge | 6.63 | Pass |
| Dark Unclear badge | 7.82 | Pass |
| Dark Missing badge | 7.31 | Pass |
| Dark edited tag (paper / deep amber) | 8.15 | Pass |
| Dark paper focus on ink bg | 14.48 | Pass |
| Dark ink on confirmed mark | 8.88 | Pass |
| Dark ink on vague mark | 6.42 | Pass |
| Dark danger on panel | 7.73 | Pass |

Rejected pairs (do not use):

| Pair | Ratio | Why rejected |
|---|---|---|
| White on amber `#FF9E20` | 2.07 | Fails AA — amber never carries light badge text |
| Amber on paper `#F4F2F2` | 1.85 | Amber is a fill, never body text |
| Light `--faint` on panel | 2.72 | Non-text only |
| Dark `--faint` on panel | 3.64 | Non-text only |

Teal and amber stay distinguishable without hue: Confirmed uses ✓ + the word Confirmed; Unclear uses ⚠ + the word Unclear.

## Typography

| Voice | Stack | Used for |
|---|---|---|
| Client voice (evidence) | `Georgia, "Times New Roman", serif` — italic for quotes | Source text, quote exhibits |
| System voice | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | Labels, body, buttons, badges |

Scale: H1 22px/700 · group header 13px/700 · item field 15px/700 · body 15px/1.55 · quote 15–16px serif · caption 13.5px muted · badge 12.5px/700.

Rule: client words = serif. System interpretation = sans.

## Shape, spacing, depth

- Radius: panel 10px · badge/button pill 999px · mark 3px
- Spacing base 4px; panel padding 20–22px; card padding 14×16px
- Shadow: none. A 1px `--line` border does the work.
- Focus: 2px `--accent-strong` outline + 2px offset, both themes, every interactive element.

## Motion

Highlight activation is a static outline, not a looping animation. `scrollIntoView` uses `smooth` only when `prefers-reduced-motion: no-preference`; otherwise `auto`.
