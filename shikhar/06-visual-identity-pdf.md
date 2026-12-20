# 06 · Visual Identity & PDF/Deck System

## Concept — “Paper & Signal”

BriefReady sits between a messy chat screenshot and a signed contract. The identity borrows from both: **paper** (pale navy `#EAF0F6`, serif client voice, exhibit tabs) for evidence, **signal** (navy `#1E3A5F` · emerald `#1B6B50` · terracotta `#C85A32` · gold `#E8B84B`) for the system's verdicts. Trust-navy + emerald-confirmed + gold-unclear read instantly; terracotta is the warm underline accent. Evidence and verdicts look like they belong to the same document.

- **Signature device — the Exhibit Tab:** every client quote carries a small tab/left-bar in its status colour with the line *“Quote found in request”*. It looks like evidence labelling in a legal bundle — instantly communicates "this is their words, checked."
- **The underline/highlight motif:** amber dashed = vague, green solid = confirmed. Reused identically in app, PDF diagrams, and deck screenshots.
- **Wordmark only — no logo tile/icon:** “BriefReady” in system sans 700 with the exhibit-tab bar (short 3px navy rule) beneath it. The wordmark + exhibit bar is the identity; no letter-tile logo anywhere.

## Voice pairing (same as app)

- Serif italic = client voice (quotes, the sample request, testimonial-style evidence)
- Sans caps = system voice (labels, status words, section titles)
- This contrast on the cover alone teaches the product: *their words vs our checks.*

## Submission PDF layout system

```text
┌───────────────────────────────────────────────────────────┐
│ BRIEFREADY                                                │
│ Turning vague requests into verified briefs.              │  serif italic tagline
│ ───────────────────────────────────────────────────────── │
│  [THE PROBLEM — in client's serif voice]                  │
│  "Build a modern website quickly"                         │
│   modern ┄┄ vague        quickly ┄┄ vague                 │
│   5 pages  ✗ not stated — we will NOT invent it           │
│                                                           │
│  [THE METHOD — pipeline diagram, signal colours]          │
│  Paste → Extract → Verify (code) → Review → Copy          │
│                                                           │
│  [STATUS LEGEND — always identical to app]                │
│  ✓ Confirmed (quote)  ⚠ Unclear  ? To be confirmed        │
└───────────────────────────────────────────────────────────┘
```

Rules for PDF/deck:
1. Status legend, colours, icons and wording are **byte-identical** to the app (`01-design-tokens.md` hexes, `02-status-badge-system.md` labels).
2. Screenshots are cropped to the Evidence Lens (both panels) — never a lone dashboard/settings shot.
3. Evidence quotes (Ignition/PMI/Reddit) set in serif italic with source line in sans caps — same exhibit treatment as product quotes. The PDF itself demonstrates the product's principle.
4. Page = pale-navy paper `#EAF0F6`, ink `#1E3A5F`, gold accent `#E8B84B` (fill only, navy text). No gradients, no stock photos, no dark cover.

## Don'ts

- ❌ Generic SaaS gradient hero / glassmorphism — contradicts “quiet paper, loud signal”
- ❌ Status colours used decoratively anywhere in the deck
- ❌ Screenshots with fake-looking invented data — use the real sample request throughout
- ❌ A different legend in the PDF than in the app (judges *will* compare)
