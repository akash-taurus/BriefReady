# Round 3 contributions — Team MakeNoMistakes

This file records Round 3 work under the member who owns it. Live Pass/Fail still belongs in [`QA_TEST_LOG.md`](QA_TEST_LOG.md). Do not treat a local happy path as a live Pass.

Hinglish / code-mixed support remains a stretch goal. It is not listed as shipped.

## Akash Maheshwari — Team Lead and Architecture

- Froze Round 3 contracts in [`lib/types.ts`](../lib/types.ts): `JobStatus`, `JobRecord`, `JobWorkspace`, `ReplyDiff`, `OutOfScopeItem`.
- Announced optional verified `outOfScope` on the extract response.
- Kept the public, no-login, `localStorage`-only rule (`briefready:jobs:v1`, with migration from `briefready:draft:v1`).
- Owns landing the Round 3 stack on `main` and the Vercel deploy of the public URL.

## Keshav Bhandari — Frontend Lead

- Built the reply panel, diff summary, and conflict chooser in [`components/ReplyDiffPanel.tsx`](../components/ReplyDiffPanel.tsx) and [`components/BriefReadyApp.tsx`](../components/BriefReadyApp.tsx).
- Built the multi-job workspace: [`components/JobBar.tsx`](../components/JobBar.tsx), [`components/JobStatusChip.tsx`](../components/JobStatusChip.tsx), and job persistence in [`lib/storage.ts`](../lib/storage.ts).
- Added Markdown download, print / Save as PDF, and `.txt` upload: [`lib/signoff.ts`](../lib/signoff.ts), [`components/SignOffPrint.tsx`](../components/SignOffPrint.tsx), [`components/InputPanel.tsx`](../components/InputPanel.tsx).
- Wired later client messages on a confirmed job through the same reply-diff path.
- Highlighted original text plus reply quotes in [`components/SplitReview.tsx`](../components/SplitReview.tsx).
- Kept the reply panel, out-of-scope section, and audit edit controls from overlapping on the desktop review layout.

## Shikhar Gupta — UI/UX and Interactive Features

- Locked Round 3 reply, job, conflict, and sign-off copy in [`design-system/07-round3-reply-jobs-signoff.md`](../design-system/07-round3-reply-jobs-signoff.md) and [`lib/copy.ts`](../lib/copy.ts).
- Specified Draft / Awaiting reply / Confirmed chips as colour + icon + text.
- Specified the sign-off Markdown and print layout, including a calm out-of-scope section.

## Sudhanshu Sharma — Backend and AI Pipeline

- Kept reply extraction on the same `/api/extract` pipeline, with quotes checked against the reply text.
- Added WhatsApp `.txt` parsing in [`lib/whatsapp.ts`](../lib/whatsapp.ts), including timestamp stripping and the 12,000-character window.
- Added out-of-scope candidate extraction in [`lib/outOfScopeExtract.ts`](../lib/outOfScopeExtract.ts) and attached verified out-of-scope items on [`app/api/extract/route.ts`](../app/api/extract/route.ts).
- Bumped the extraction prompt to `1.2.2` so conversational hedges stay in `vagueTerms` instead of becoming separate audit items.

## Mayank Kumar Chauhan — Verification and Core Logic

- Implemented `diffBrief()`, conflict choice, out-of-scope verification, and mid-project scope matching in [`lib/verification.ts`](../lib/verification.ts).
- Fixed first-reply matching so a positional id cannot overwrite a different field.
- Stopped leftover hedges such as `modern`, `around`, `ideally`, and `maybe` from becoming Style / Clarity Unclear cards.
- Confirmed a direct stated purpose such as selling cakes, cookies, and custom orders, while keeping hedged Budget and Deadline Unclear.
- Dropped a Pages item that only repeated already extracted features.
- Matched reply content fields such as Content status onto an open Content owner / Content & assets item.

## Adhiraj Thakur — Frontend UI, Reliability & QA / Docs

- Led the Matte Graphite / Warm Paper UI redesign and Round 3 UI polish across [`app/globals.css`](../app/globals.css), [`components/BrandLockup.tsx`](../components/BrandLockup.tsx), and the Round 3 components (`Upload .txt` alignment, `Sample .txt` preset, cleaned `Saved jobs` rail with inline rename/status & mobile slide-over drawer, 4th `Reply` tab + 1-click demo chips including `Try scope addition`, collapsed empty `Out of scope` strip, and `--- Client reply N ---` source dividers), building alongside Keshav Bhandari's core Round 3 frontend wiring.
- Upgraded the agency-grade `@media print` stylesheet and [`components/SignOffPrint.tsx`](../components/SignOffPrint.tsx) client sign-off layout.
- Implemented reliability hardening and bug fixes across [`components/BriefReadyApp.tsx`](../components/BriefReadyApp.tsx), [`components/QuestionsPanel.tsx`](../components/QuestionsPanel.tsx), [`lib/signoff.ts`](../lib/signoff.ts), [`lib/storage.ts`](../lib/storage.ts), [`lib/whatsapp.ts`](../lib/whatsapp.ts), and tests: in-flight double-click request locks, same-reply idempotency, empty/binary/plain/`.txt` length guards, refresh recovery, accurate `Unclear` vs `Missing` question badges, clearing stale reply questions after diffing, non-active job rename/status persistence, preserving edited `missing` values in Markdown export, and isolating reply API errors.
- Added Round 3 fixtures T10–T14 in [`docs/QA_FIXTURES.md`](QA_FIXTURES.md), recorded the live QA matrix in [`docs/QA_TEST_LOG.md`](QA_TEST_LOG.md), and authored [`README.md`](../README.md), [`docs/ROUND3_PDF_PATCH.md`](ROUND3_PDF_PATCH.md), [`docs/SUBMISSION_FORM_COPY.md`](SUBMISSION_FORM_COPY.md), and the Product Roadmap.
