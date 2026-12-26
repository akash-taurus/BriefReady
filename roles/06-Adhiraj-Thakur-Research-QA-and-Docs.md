# 06 — Adhiraj Thakur · Research, QA & Docs — Execution Pack

**Round 2 outcome:** P0 defects = 0 on deployed build **22 Dec**; truthful README + updated-PDF packet ready for Akash **22 Dec noon**.
**You own:** Q1, DOC1 (co) · test log, `README.md`, evidence sections (§1/§2/§9/§10). **Test the deployed URL, never code-reading.**

## First Actions (19–20 Dec, don't wait for polish)

- [ ] Build test log template (cols: ID, input, expected, actual, severity, owner, status) in repo
- [ ] Prepare fixtures: sample vague request, clear request (zero gaps), hallucinated-quote fixture, reply fixture
- [ ] Draft README skeleton (setup/env/architecture/limitations) so DOC1 is fill-in, not start-from-zero

## Task Sequence

| ID | Task | Due | Acceptance |
|----|------|-----|-----------|
| Q1a | Smoke test v1 deployed link (20 Dec eve deploy) — judge script pass 1 | 20 Dec night | Script results logged; blockers filed same night |
| Q1b | Full matrix T1–T12 on deployed build (table below) | 21–22 Dec | Every row: Pass/Fail + evidence; P0 fails → owner → retest |
| Q1c | Forced-failure tests: Groq down (T8), both down→heuristic (T9-variant), offline retry | 22 Dec | Fallback **demonstrated**, logs/screenshots saved |
| Q1d | A11y pass with Shikhar: labels, focus, AA light/dark, keyboard-only core flow, status≠colour-only | 22 Dec | Checklist signed or defects filed P1 |
| DOC1a | README final: setup (`npm install/dev/build`, env table), architecture pipeline, model/API disclosure, verification limitation, privacy (no server storage, `localStorage`, omit sensitive data, keys server-side, nothing auto-sent), roadmap R3 | 22 Dec noon | Fresh-clone setup steps actually followed once |
| DOC1b | Updated PDF evidence/impact/roadmap text → Akash/Shikhar for assembly | 22 Dec noon | Every stat/quote sourced+dated (table below); zero claims beyond deployed build |

## Test Matrix T1–T12 (execute verbatim; add rows, never drop)

| ID | Case | Pass condition | Fix owner |
|----|------|----------------|-----------|
| T1 | Empty input | Inline prompt, no API call | Keshav |
| T2 | Very short (“hi”) | Gentle prompt, no nonsense extraction | Keshav/Sudhanshu |
| T3 | Very long chat paste | Works or clear limit error; highlights locate | Sudhanshu/Keshav |
| T4 | Missing deadline/pages/owner | “To be confirmed” + questions | Mayank |
| T5 | Hallucinated quote fixture | Renders Missing/Unverified — **release blocker if Confirmed** | Mayank |
| T6 | Vague-only (“modern… quickly”) | All Unclear/Missing, calm UI | Shikhar/Mayank |
| T7 | Number/date mismatch vs quote | Downgraded (R3) | Mayank |
| T8 | Groq forced failure | Gemini serves identical shape | Sudhanshu |
| T9 | Both providers down | Heuristic serves OR retry banner, text intact | Sudhanshu/Keshav |
| T10 | Partial client reply (if R2 shim) / design-note check | Answered→Confirmed logic documented for R3 | Mayank |
| T11 | Refresh mid-edit | Draft restored | Keshav |
| T12 | Mobile 375px + dark mode + keyboard | Tabs, AA contrast, focus visible | Shikhar/Keshav |

## Evidence Table (reuse in Updated PDF — cite-or-cut)

| Claim | Source |
|-------|--------|
| 57% agencies lose $1k–$5k/mo unbilled creep; 30% >$5k; 78% rarely charge | Ignition 2025 (273 leaders) |
| 52% projects scope creep (↑ from 43%) | PMI Pulse 2018 benchmark |
| “Want a website… no goal/audience/vision” + freelancer-accepts-vagueness | r/Solopreneur Feb 2026 |
| Creep starts pre-kickoff | r/freelancing Mar 2026 |
| Trello/Notion useless; clients stay on WhatsApp | r/freelancing Aug 2026 |
| 23 hrs extra free on 20-hr job | r/freelance Nov 2025 |
| LLMs “confidently invent requirements” | r/startups Feb 2026 |

Personas (§2): solo freelancers · 2–10 studios · student/campus teams — run one test fixture as each.

## Submission Contributions

- Features list = only Q1-passed behaviour, worded for judges (no P2 items).
- Tech details section sourced from Sudhanshu/Mayank merged code, not intentions.
- Limitations paragraph: quote-match≠interpretation; heuristic weaker than LLM; `localStorage` single-device; external API processing of pasted text.

## If Behind

Prioritise T5,T7,T8,T9,T11 + judge script; defer T3/T10-depth and PDF polish. **Never cut:** incognito verification of all links, blocker retest loop.

## Definition of Done

- [ ] T1–T12 executed on final URL; P0 defects zero; log handed to Akash
- [ ] README setup followed from clean clone; disclosure/privacy/limitations accurate
- [ ] A judge finds no unsupported claim in PDF/README

**Do not:** test only happy path · mark pass from code · promise R3 features as shipped · submit separately (Akash only).

## Round 3 work (Adhiraj Thakur)

Recorded in [`../docs/ROUND3_CONTRIBUTIONS.md`](../docs/ROUND3_CONTRIBUTIONS.md).

- Added T10–T14 fixtures and the Round 3 live matrix.
- Live rows stay `NEEDS_MANUAL_CHECK` until the deployed URL is tested.
- README and contribution notes must not claim Round 3 is live before that Pass.
