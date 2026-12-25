# Round 3 improvements — role distribution

Deadline: Tuesday 29 Dec 2026, 23:59 IST.

Repo: `Z:\CODEBASE\BreifReady`. Live app: `https://briefready-sandy-eta.vercel.app`. Shared types live in `lib/types.ts`. Reply-diff rules live in `docs/REPLY_DIFF_DESIGN.md`. T10 reply fixture lives in `docs/QA_FIXTURES.md`. Pipeline order stays: extract, Zod, `verify()`, then render. No login, no database, browser `localStorage` only.

## 1. Reply re-analysis

Paste the client reply. Missing items flip to Confirmed only with verbatim reply quotes. Contradictions are surfaced. Fields with `editedByUser` are never overwritten. Show a diff summary.

### Akash
- Freeze the `ReplyDiff` contract in `lib/types.ts`. Keep the reply path on the public deploy.
- Hours: ~4h
- Deliverable: frozen `ReplyDiff` types, plus a live URL where a reply can be pasted and re-analyzed

### Keshav
- Build the paste-reply panel, diff summary, and per-conflict choice. Keep the existing paste, review, edit, and copy flow working.
- Hours: ~24h
- Deliverable: after the T10 reply is pasted, Pages, Deadline, and Content owner show as Confirmed with quotes from the reply

### Mayank
- Implement `diffBrief()` in `lib/verification.ts`. Match by `id`, then by normalized `field`. Apply the conflict rules. Add a unit test for every transition row in `docs/REPLY_DIFF_DESIGN.md`.
- Hours: ~16h
- Deliverable: no Confirmed item without a reply quote; `editedByUser` values are never overwritten silently; diff counts match the engine transitions

### Sudhanshu
- Run extraction on the reply text through `/api/extract`. Verify quotes against the reply, not the original request. Downgrade hallucinated reply quotes.
- Hours: ~14h
- Deliverable: live reply extraction, with the Groq to Gemini to heuristic fallback still working on the reply path

### Shikhar
- Lock the reply panel, diff summary (`3 answered · 1 conflict · 2 still open`), and conflict chooser spec and copy.
- Hours: ~4h
- Deliverable: locked reply, diff, and conflict strings that Keshav can render without inventing copy

### Adhiraj
- Prepare T10 and conflict-reply fixtures. On the deployed URL, test Missing to Confirmed and the conflict chooser.
- Hours: ~6h
- Deliverable: QA log Pass/Fail evidence for reply re-analysis

## 2. Saved client job records

Multi-client workspace with statuses draft, awaiting reply, and confirmed. Support mid-project scope additions. Clients still need no accounts.

### Akash
- Freeze `JobRecord` and `JobStatus` in `lib/types.ts`. Keep the localStorage-only rule. Deploy the jobs workspace.
- Hours: ~4h
- Deliverable: frozen job types and a public jobs workspace with no login

### Keshav
- Build the job list: create, switch, rename, and statuses draft to awaiting to confirmed (~24h). On a confirmed job, paste a later client message and show the scope-addition UI (~10h). Migrate the old single draft key `briefready:draft:v1` into the first job.
- Hours: ~24h list/statuses + ~10h scope-addition UI
- Deliverable: two jobs survive refresh; a new scope item appears as a diff row; earlier user edits remain

### Mayank
- Reuse `diffBrief()` for a mid-project addition. Preserve existing `editedByUser` fields.
- Hours: ~6h
- Deliverable: a later message on a confirmed job returns a stable diff payload

### Sudhanshu
- Run the same extract pipeline on a scope-addition message. Keep the API contract stable when the user switches jobs.
- Hours: ~3h
- Deliverable: a later client message extracts, then reaches verify and diff

### Shikhar
- Spec the job list and status chips: Draft / Awaiting reply / Confirmed. Always pair colour, icon, and text.
- Hours: ~3h
- Deliverable: locked job-status spec

### Adhiraj
- On the deployed URL, test two jobs, a status change, refresh, and a scope addition.
- Hours: ~4h
- Deliverable: QA evidence that jobs and mid-project additions work on the deployed build

## 3. Sign-off exports + txt intake

One-click PDF and Markdown approval documents with explicit out-of-scope boundaries, plus `.txt` WhatsApp export ingestion. PDF means browser print or Save as PDF, not a custom PDF library.

### Akash
- Keep print / Save as PDF. Do not add a custom PDF library. Deploy the export path.
- Hours: ~3h
- Deliverable: Markdown download and print available on the live URL

### Keshav
- Add Markdown download, print / Save as PDF, and `.txt` upload. The sign-off document must include quotes, user edits, the checklist, and out-of-scope lines.
- Hours: ~20h
- Deliverable: the downloaded `.md` opens cleanly; the print layout is readable; a `.txt` upload reaches the textarea or analyze path

### Mayank
- Verify out-of-scope lines with the same quote rules. An item cannot be Confirmed without a verbatim quote.
- Hours: ~4h
- Deliverable: an invented out-of-scope line never renders as Confirmed

### Sudhanshu
- Build the WhatsApp `.txt` parser and out-of-scope extraction. The current input cap is 12,000 characters: window long exports or return a clear limit error.
- Hours: ~16h
- Deliverable: a typical `.txt` export ingests; the T3a cafe paste surfaces the out-of-v1 line

### Shikhar
- Spec the sign-off Markdown and print layout, including the out-of-scope section. Style out-of-scope as a calm section, not an error.
- Hours: ~5h
- Deliverable: print and Markdown specimen showing quotes, edits, checklist, and out-of-scope

### Adhiraj
- On the deployed URL, test Markdown download, print, `.txt` upload, and out-of-scope. Document only behaviour that passed.
- Hours: ~6h
- Deliverable: QA evidence for export and txt intake, plus truthful Round 3 notes

---

All six members — Akash, Keshav, Mayank, Sudhanshu, Shikhar, and Adhiraj — are covered on all three improvements.
