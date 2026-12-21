# BriefReady — Round 2 PDF Sections (Paste-Ready for Akash)

**Owner:** Adhiraj Thakur (Research, QA & Docs)  
**Target:** Akash Maheshwari & Shikhar Gupta (Updated PDF Assembly)  
**Truthfulness Gate:** In Phase 1, the Verified Features List below is a template awaiting Phase 2 (`Q1`) execution on `DEPLOYED_URL`. **Do not paste unverified features into the final PDF until Phase 2 confirms them.**

---

## 1. Evidence & Impact Summary (Cite-or-Cut)

| Claim | Source |
|-------|--------|
| **57%** of agencies lose **\$1k–\$5k/month** to unbilled scope creep; **30%** lose **>\$5k/month**; **78%** rarely charge for it | Ignition 2025 (273 agency leaders) |
| **52%** of projects experience scope creep (up from **43%**) | PMI Pulse 2018 benchmark |
| Clients say *"Want a website… no goal/audience/vision"* while freelancers accept vagueness | r/Solopreneur (Feb 2026) |
| Scope creep starts **pre-kickoff** | r/freelancing (Mar 2026) |
| PM tools (Trello/Notion) go unused during intake because **clients stay on WhatsApp** | r/freelancing (Aug 2026) |
| Freelancers work **23 extra hours free** on a 20-hour job | r/freelance (Nov 2025) |
| Generic LLMs **"confidently invent requirements"** on vague prompts | r/startups (Feb 2026) |

### Target Personas
- **Solo Freelancers:** Convert 1–3 line WhatsApp/DM requests into clear confirmation questions without PM overhead.
- **2–10 Person Studios / Agencies:** Catch missing page counts, deadlines, and content ownership before \$1k–\$5k/month of unbilled creep begins.
- **Student / Campus Teams:** Turn informal group-chat event requests into structured, owner-assigned briefs.

---

## 2. Verified Features List *(Phase 2 execution recorded in `docs/QA_TEST_LOG.md` §6)*

- Public single-page web app (no login/sign-up wall)
- Input guard for empty/too-short requests + built-in sample request
- `POST /api/extract` pipeline with Groq → Gemini Flash → offline heuristic fallback
- Deterministic Quote-Verification Engine (`verify()`): unverified or hallucinated claims downgrade to `"To be confirmed"`
- Split-screen Original Request (`<mark>` quote highlights) ⇄ Verified Audit / Editable Brief (`"Edited by user"` tag)
- Separate plain-text **Copy for WhatsApp / Email** and **Copy Brief** actions
- Browser `localStorage` draft persistence, mobile `375px` tab layout, and light/dark mode

---

## 3. Technical Details & Disclosures

- **Stack:** Next.js (App Router), React, TypeScript, Zod, Vercel; UI styling via the `design-system/` tokens in `app/globals.css` (no Tailwind/shadcn runtime dependency in the shipped build).
- **4-Step Pipeline:** `Raw Input → Context-aware Structured JSON Extraction (prompt v1.1.0; Groq openai/gpt-oss-120b → Gemini gemini-3.5-flash-lite → Heuristic) → Zod + Deterministic Quote Verification (R1–R5) → UI Render`.
- **Key Decisions:** Next.js monolith (`D1`), multi-provider + offline heuristic fallback (`D2`), deterministic code verification (`D3`), `localStorage`-only persistence (`D4`), fail-closed `"To be confirmed"` downgrade (`D5`).
- **Privacy & Security:** No server database or server-side storage of pasted text; API keys (`GROQ_API_KEY`, `GEMINI_API_KEY`) strictly server-side; UI warns users to omit sensitive data; nothing is auto-sent to clients.

---

## 4. Known Limitations & Round 3 Roadmap

### Known Limitations
- **Quote match ≠ semantic certainty:** A verbatim substring match proves the words exist in the original request, not that the AI interpreted their intent correctly — which is why `sourceQuote` is always shown beside `Confirmed` items for human review.
- **Heuristic fallback scope:** Offline heuristic extraction has narrower recall than LLM extraction, though it still passes through `verify()`.
- **Single-device persistence:** `localStorage` drafts do not sync across devices.
- **External API transit:** Full LLM extraction sends pasted text to external AI APIs (Groq/Gemini) from the server route.

### Round 3 Roadmap *(Planned — Not Shipped in Round 2)*
1. **Reply re-analysis diffing:** Paste a client's follow-up reply to transition `Missing` → `Confirmed` while preserving `editedByUser` edits.
2. **Saved client job records:** Multi-brief tracking across `draft` / `awaiting` / `confirmed` states.
3. **Sign-off exports & chat intake:** PDF/Markdown brief export and `.txt` WhatsApp chat ingestion.
