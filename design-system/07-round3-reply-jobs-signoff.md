# 07 · Round 3 Reply, Jobs, and Sign-off — SH3

Owner: Shikhar Gupta. Keshav renders these strings and states exactly.

## Job status chips

Always pair colour, icon, and text. Never colour-only.

| Status | Label | Icon |
|---|---|---|
| `draft` | Draft | pencil |
| `awaiting` | Awaiting reply | clock |
| `confirmed` | Confirmed | check |

## Reply panel

- Title: `Paste the client reply`
- Hint: `Missing items become Confirmed only when the reply contains a verbatim quote.`
- Primary action: `Re-analyze reply`
- On a confirmed job: `Add later client message`

## Diff summary

Counts come from `ReplyDiff` only:

```text
3 answered · 1 clarified · 1 conflict · 2 still open
```

Conflict chooser buttons: `Keep current` · `Accept reply`

## Empty / error copy

- Reply too short: `Paste a little more of the client reply (at least a sentence) — then re-analyze.`
- `.txt` fail: `That .txt file could not be read. Paste the chat instead, or try another export.`
- Export fail: `The sign-off file could not be downloaded. Try print instead.`
- No jobs: `No saved jobs yet. Analyze a request to start the first job.`

## Out of scope

Heading: `Out of scope`. Calm section, same surface as the brief. Not error-styled.

## Sign-off Markdown / print

Include original request, replies, confirmed quotes, Edited by user tags, checklist, and out-of-scope. PDF means browser print / Save as PDF.
