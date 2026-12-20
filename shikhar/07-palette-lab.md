# 07 · Palette Lab — Three Candidates Tried

Tried in `preview.html` (palette switcher, light + dark each). All mappings computed for WCAG contrast; every *chosen* text pair ≥ 4.5:1 after derived-shade fixes. Default system (`tokens.css` + `01/02/06`) is now **Candidate A**; B and C remain switchable in preview until a final pick is called.

## Candidate A — Navy · Emerald · Terracotta *(current default)*
`#1E3A5F` navy · `#1B6B50` emerald · `#C85A32` terracotta · `#E8B84B` gold

| Role | Light | Dark |
|---|---|---|
| bg / panel | `#EAF0F6` / `#FBFCFD` | `#1E3A5F` / `#27476E` |
| ink / muted | `#1E3A5F` / `#4E657F` | `#F2F6FA` / `#B9CCE0` |
| primary fill | navy, pale text (10.79:1) | gold, navy text (6.24:1) |
| Confirmed badge | white on emerald (6.43) | pale on emerald (6.03) |
| Unclear badge | navy on gold (6.24) | navy on gold (6.24) |
| Missing badge | navy on pale navy (9.10) | pale navy on deep navy (8.60) |

- ⚠ Fix applied: terracotta as a badge *fill* fails with white (4.23:1) and dark (4.07:1) text → terracotta is the unclear dashed underline + edited-tag tint; gold carries the Unclear badge.
- **Character:** trust-navy + emerald-confirmed reads instantly; gold unclear pops warmly. Most "product-ready" of the three — every status owns a distinct, semantic hue.

## Candidate B — Cobalt · Forest · Coral
`#2248C9` cobalt · `#176B44` forest · `#D98200` orange · `#D64550` coral

| Role | Light | Dark |
|---|---|---|
| bg / panel | `#E8EDFB` / `#FBFCFF` | `#16265E` / `#1E3380` |
| ink / muted | `#1A3696` / `#52648C` | `#F2F5FF` / `#B9C6EE` |
| primary fill | cobalt, white text (7.40:1) | cobalt, white text (7.40:1) |
| Confirmed badge | white on forest (6.52) | white on forest (6.52) |
| Unclear badge | dark brown on orange (5.92) | dark brown on orange (5.92) |
| Missing badge | slate on pale cobalt (8.76) | pale cobalt on deep navy (8.19) |

- ⚠ White on orange is 2.94:1 → unclear badge uses near-black brown text. Coral `#D64550` is reserved for danger/error family (deepened to `#A62B38` for text, 6.77:1).
- **Character:** energetic startup blue + forest green. Highest saturation of the three — boldest, loudest, most "tech product." Cobalt ink is very saturated for body text at length.

## Candidate C — Claret · Teal · Ochre
`#6B2137` claret · `#146664` deep teal · `#D4882A` ochre · `#42689B` steel blue

| Role | Light | Dark |
|---|---|---|
| bg / panel | `#F3E7EB` / `#FDF9FA` | `#6B2137` / `#7C2A42` |
| ink / muted | `#6B2137` / `#75535F` | `#FBF3F0` / `#E3C4CC` |
| primary fill | claret, pale text (10.59:1) | teal, white text (6.74:1) |
| Confirmed badge | white on teal (6.74) | white on teal (6.74) |
| Unclear badge | dark brown on ochre (5.44) | dark brown on ochre (5.44) |
| Missing badge | steel-dark on pale steel (5.63) | pale on steel blue (5.00) |

- ⚠ White on ochre is 2.86:1 → dark-brown text. Dark focus needed lightened ochre `#F0BC7A` (5.37:1 on claret panel).
- **Character:** luxury editorial — burgundy + teal + ochre feels like a premium annual report. Most distinctive for print/PDF; in-app, claret ink is softer than navy/cobalt for long reading.

## Verdict

| Criterion | A · Navy/Emerald | B · Cobalt/Forest | C · Claret/Teal |
|---|---|---|---|
| Status separation (hue semantics) | ★★★★★ emerald/gold/navy | ★★★★★ forest/orange/cobalt | ★★★★ teal/ochre/steel |
| AA headroom (worst chosen pair) | 6.03 | 5.22* | 5.00 |
| Distinctiveness in a hackathon sea of blue | ★★★★ (gold unclear is unusual) | ★★ (cobalt = default tech blue) | ★★★★★ (claret is rare) |
| Fit with serif “paper” concept | ★★★★ | ★★★ | ★★★★★ |

\* B's 5.22 is the rejected white-on-orange alternative; chosen pairs ≥ 5.92.

**Recommendation: Candidate A (Navy/Emerald/Terracotta) as the app system** — already re-based into `tokens.css` + `01/02/06` docs. **Candidate C for the submission PDF cover** if maximum stand-out is wanted (preview proves both its themes). Candidate B only if the team explicitly wants loud startup energy.

To switch the default: name the winner and `tokens.css` + docs re-base in one pass (preview overrides already prove light+dark for all three).
