# 01 · Design Tokens — “Paper & Signal” (Navy/Emerald/Terracotta edition)

Core palette (as supplied): navy `#1E3A5F` · emerald `#1B6B50` · terracotta `#C85A32` · gold `#E8B84B`.
Emerald = Confirmed. Gold = Unclear (terracotta is its underline/tag tint — see fill rule below). Navy = primary/ink/missing family. Signal colours reserved exclusively for status.

## Colour — Light

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#EAF0F6` | Page background (pale navy paper) |
| `--panel` | `#FBFCFD` | Cards/panels |
| `--soft` | `#DCE6EF` | Inputs, source-text well |
| `--ink` | `#1E3A5F` ◆ | Primary text (navy) |
| `--muted` | `#4E657F` | Secondary text |
| `--faint` | `#8A9BAE` | **Non-text only** (icons, placeholders) — never body text |
| `--line` | `#C8D6E4` | Borders/dividers (decorative) |
| `--primary` | `#1E3A5F` ◆ | Navy **fill** — buttons, always with `--on-primary` text |
| `--on-primary` | `#F5F8FA` | Text on primary fills (both themes) |
| `--accent-strong` | `#1E3A5F` ◆ | Focus ring, edited-tag text, accent text |
| `--primary-soft` | `#F6E3D8` | “Edited by user” tag fill (terracotta tint) |
| `--confirmed-text` / `--confirmed-bg` / `--confirmed-line` / `--confirmed-mark-bg` | `#FFFFFF` / `#1B6B50` ◆ / `#1B6B50` ◆ / `#D3E8DC` | ✓ Confirmed (emerald fill; mark = pale wash) |
| `--unclear-text` / `--unclear-bg` / `--unclear-line` / `--unclear-mark-bg` | `#1E3A5F` ◆ / `#E8B84B` ◆ / `#C85A32` ◆ / `#F7EBC3` | ⚠ Unclear (gold fill, terracotta dashed underline) |
| `--missing-text` / `--missing-bg` / `--missing-line` | `#1E3A5F` ◆ / `#DCE6EF` / `#9DB8D2` | ? Missing/Unverified (pale navy fill) |
| `--danger` | `#A33B2E` | Errors that block (terracotta-deepened) |

◆ = exact supplied palette colour. Others are tints/shades derived from those four hues.

## Colour — Dark

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#1E3A5F` ◆ | Page (navy) |
| `--panel` | `#27476E` | Cards/panels (navy lightened) |
| `--soft` | `#2F537E` | Inputs, wells |
| `--ink` | `#F2F6FA` | Primary text |
| `--muted` | `#B9CCE0` | Secondary text (pale navy) |
| `--faint` | `#7E97B0` | Non-text only |
| `--line` | `#3A5A80` | Borders |
| `--primary` | `#E8B84B` ◆ | Gold fill — buttons in dark |
| `--on-primary` | `#1E3A5F` ◆ | Navy text on gold fills (6.24:1) |
| `--accent-strong` | `#E8B84B` ◆ | Focus ring, edited-tag text |
| `--primary-soft` | `#453A16` | Edited-tag fill (deep gold-brown) |
| `--confirmed-*` | `#F5F8FA` / `#1B6B50` ◆ / `#3FA97C` / mark `#2A6B5E` | ✓ Confirmed (same emerald badge) |
| `--unclear-*` | `#1E3A5F` ◆ / `#E8B84B` ◆ / `#C85A32` ◆ / mark `#6B5320` | ⚠ Unclear (same gold badge) |
| `--missing-*` | `#B9CCE0` / `#162C47` / `#52799E` | ? Missing |
| `--danger` | `#FFB4A2` | Errors |

## Contrast evidence (computed, WCAG relative luminance — all text pairs ≥ 4.5:1 AA)

| Pair | Ratio | Pair | Ratio |
|---|---|---|---|
| Light ink on panel | 11.20 ✓ | Dark ink on panel | 8.74 ✓ |
| Light muted on panel | 5.85 ✓ | Dark muted on panel | 5.77 ✓ |
| Light muted on bg | 5.24 ✓ | Pale on navy primary | 10.79 ✓ |
| Light accent on bg | 10.02 ✓ | Navy on gold primary | 6.24 ✓ |
| Light confirmed badge (white/emerald) | 6.43 ✓ | Dark confirmed badge | 6.03 ✓ |
| Light unclear badge (navy/gold) | 6.24 ✓ | Dark unclear badge (navy/gold) | 6.24 ✓ |
| Light missing badge | 9.10 ✓ | Dark missing badge | 8.60 ✓ |
| Light edited tag | 9.26 ✓ | Focus gold on navy bg | 6.24 ✓ |
| Source ink on confirmed-mark wash | 8.95 ✓ | | |

Reproduce: standard WCAG contrast formula on the hex pairs above. Adhiraj re-checks the built UI, not just this table.
**Terracotta rule:** `#C85A32` as a badge *fill* fails with white text (4.23:1) and dark text (4.07:1) — so terracotta never carries badge text. It works as the unclear dashed underline, the edited-tag tint, and `--danger`'s family. Gold carries the Unclear badge instead.

## Typography — two voices

| Voice | Stack | Used for |
|---|---|---|
| **Client voice** (evidence) | `Georgia, "Times New Roman", serif` — italic for quotes | Source text, quoted exhibits |
| **System voice** | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | Everything else: labels, body, buttons |

- Scale: H1 21px/700 · panel title 12.5px caps/700/letter-spacing .09em (muted) · item field 15px/700 · body 15px/1.55 · quote 15px serif italic · caption 13.5px muted
- **Rule:** if it's the client's words → serif. If it's our interpretation → sans. A user should be able to tell evidence from analysis by typeface alone.

## Shape, spacing, depth

- Radius: panel/card 14px · input/button 999px (pills) or 10px · badge 999px · mark 4px
- Spacing base 4px; panel padding 22px; card padding 14×16px; section gaps 20px
- Shadow: **none** either theme (1px `--line` border does the work). Flat paper, not floating glass.
- Focus: `2px solid var(--accent-strong)` + `2px offset`, both themes, always.

## Motion

- Highlight activation: 150ms ease background pulse; scroll-into-view respects `prefers-reduced-motion` (jump, don't animate). No other animation in the product path.
