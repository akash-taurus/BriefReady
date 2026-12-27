# BriefReady — Round 3 PDF Patch (Paste-Ready for Akash)

**Owner:** Adhiraj Thakur (Frontend UI, Reliability & QA / Docs)  
**Target:** Akash Maheshwari (`BriefReady-Round3-Submission.pdf` update)  
**Repo Check Note:** The source file/script that builds `BriefReady-Round3-Submission.pdf` is not stored in this repository (only the compiled `docs/BriefReady-Round2-Submission.pdf` is present), so this patch contains exact paste-ready updates verified against `r3-final-changes` and `lib/providers.ts`.

---

## 1. Exact Model IDs Verified in `lib/providers.ts` & `lib/prompts.ts`

Use these exact strings wherever the Round 3 PDF lists backend models or prompt version:

| Setting | Exact Value in Code | Source |
|---------|---------------------|--------|
| **Groq Primary Default (`DEFAULT_GROQ_MODEL`)** | `openai/gpt-oss-120b` | `lib/providers.ts` line 28 |
| **Google Gemini Fallback Default (`DEFAULT_GEMINI_MODEL`)** | `gemini-3.5-flash-lite` | `lib/providers.ts` line 29 |
| **Extraction Prompt Version (`PROMPT_VERSION`)** | `1.2.2` | `lib/prompts.ts` line 12 |
| **Provider Timeout (`DEFAULT_TIMEOUT_MS`)** | `15,000 ms` | `lib/providers.ts` line 30 |

*(Action: Verify the PDF's Gemini model string matches `gemini-3.5-flash-lite` exactly — do not list older/other Gemini model names unless overriding `GEMINI_MODEL` in Vercel env.)*

---

## 2. Typo Fixes (Find & Replace in Round 3 PDF)

| Current Typo in PDF | Replace With |
|---------------------|--------------|
| `rfreelancing/` | `r/freelancing` |
| `No accountsdatabase/;` | `No accounts or database;` |
| `vague Terms` | `vagueTerms` |
| `Make NoMistakes` | `MakeNoMistakes` |

---

## 3. Compact Testing Details Summary Table (Paste-Ready)

| Verification Area | Scope & Execution | Observed Result |
|---|---|---|
| **Unit & Verification Suite** | `npm test` (`tsx --test tests/*.test.ts`), `npm run test:vitest` (`vitest run __tests__`), `npm run typecheck`, `npm run build` | **118/118** Node tests (28 suites) + **73/73** Vitest tests (2 files) = **191/191 passed**; `0` TS errors; clean Next.js `16.5.3` build |
| **Live T10–T14 Matrix on Vercel** | Executed on `https://briefready-sandy-eta.vercel.app` (26 Dec 2026, `docs/QA_TEST_LOG.md` §7) | **Pass:** T10 reply confirmation with reply quotes, T11 conflict chooser (`Keep current` / `Accept reply`), T12 multi-job persistence, T13 `.txt` upload, T14 `.md`/print export, T3a `Out of scope` |
| **Reliability & Idempotency Hardening** | Audited on `r3-final-changes` UI/storage/parser & unit tests (`tests/round3.test.ts`, `tests/frontend.test.ts`) | In-flight double-click lock (`Analyze` / `Re-analyze`), idempotent duplicate-reply notice, binary/empty/plain/12k+ `.txt` guards, `replyDiff` refresh persistence, accurate `Unclear` vs `Missing` question badges |
| **Mobile `375px` & Accessibility** | Verified in `StatusBadge`, `JobStatusChip`, `app/globals.css`, and `@media print` | Colour + icon + text on all status & job chips, WCAG AA matte dark (`#151517`/`#1C1C1F`) & light (`#EFECE6`/`#F8F6F2`) tokens, keyboard focus rings, compact 4-tab `375px` layout, `prefers-reduced-motion`, clean `#FFFFFF` print sign-off |

---

## 4. Paste-Ready §9. Product Roadmap & Future Development Plan

*(Insert as **§9. Product Roadmap & Future Development Plan**, and shift the current Team section from §9 to **§10. Team Contributions**.)*

### §9. Product Roadmap & Future Development Plan

- **Near-Term (30 days):**
  - Hinglish / code-mixed normalization and extraction so informal bilingual client chats verify accurately.
  - One-click WhatsApp share links to send plain-text clarification questions faster.
  - Expanded `.txt` parser supporting forwarded email threads and Slack pastes alongside WhatsApp exports.
- **Mid-Term (60–90 days):**
  - Optional cloud sync and shared workspaces for 2–10 person studios while keeping zero-login browser mode (`localStorage`) as the default.
  - Reusable scoping templates tailored by project type (website, app, branding, marketing, consultation).
- **Long-Term:**
  - Post-kickoff scope-change tracking converted directly into billable change-order addendums.
  - Direct export integrations to Notion, Linear, and invoicing tools.

---

## 5. Updated Member Entry for §10. Team Contributions (Adhiraj Thakur)

*(Keep Akash, Keshav, Shikhar, Sudhanshu, and Mayank entries unchanged — Keshav Bhandari remains Frontend Lead for the core Round 3 wiring. Update Adhiraj Thakur's row/entry to:)*

- **Role:** `Frontend UI, Reliability & QA / Docs`
- **Contributions:** UI redesign & Round 3 UI polish (`Upload .txt` alignment, `Sample .txt`, cleaned `Saved jobs` rail with inline rename/status & mobile drawer, 4th `Reply` tab + 1-click demo chips, collapsed empty `Out of scope`, reply dividers); agency-grade `@media print` & `SignOffPrint` layout; reliability hardening & bug fixes (double-click locks, same-reply idempotency, bad/binary/plain `.txt` guards, refresh recovery, `Unclear` vs `Missing` question badges, clearing stale reply questions, non-active job persistence, preserving edited missing values in Markdown export, isolating reply errors); plus T10–T14 fixtures, live QA on Vercel, `README.md`, and the Product Roadmap.
