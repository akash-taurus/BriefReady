import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatDiffSummary } from "../lib/copy";
import { extractOutOfScopeCandidates } from "../lib/outOfScopeExtract";
import { briefItemsToRaw } from "../lib/replyItems";
import { formatSignOffMarkdown } from "../lib/signoff";
import {
  createEmptyJob,
  jobFromLegacyDraft,
  parseJobWorkspace,
  removeJobFromWorkspace,
} from "../lib/storage";
import { verifyOutOfScopeItems } from "../lib/verification";
import { parseWhatsAppExport } from "../lib/whatsapp";

const T3A = `Maybe an Instagram feed section too?? Let's keep online ordering out of v1 unless it's super easy.`;

const WHATSAPP = `[10:02 am, 18/12/2026] Priya (Client): Hey!! Hope u r doing well
[10:04 am, 18/12/2026] Priya (Client): Need a modern website.
Need a contact form too.`;

describe("Round 3 WhatsApp .txt parser", () => {
  it("strips timestamps and names and keeps continuation lines", () => {
    const parsed = parseWhatsAppExport(WHATSAPP);
    assert.equal(parsed.error, null);
    assert.equal(parsed.truncated, false);
    assert.match(parsed.text, /Need a modern website/);
    assert.match(parsed.text, /Need a contact form too/);
    assert.equal(parsed.text.includes("Priya"), false);
    assert.equal(parsed.text.includes("10:02"), false);
  });

  it("windows exports longer than 12,000 characters", () => {
    const parsed = parseWhatsAppExport("Need a website. ".repeat(900));
    assert.equal(parsed.truncated, true);
    assert.ok(parsed.text.length <= 12_000);
  });
});

describe("Round 3 out-of-scope extraction", () => {
  it("surfaces the T3a online-ordering line with a verbatim quote", () => {
    const candidates = extractOutOfScopeCandidates(T3A);
    assert.ok(candidates.length >= 1);
    const verified = verifyOutOfScopeItems(candidates, T3A);
    assert.equal(verified[0]?.status, "confirmed");
    assert.ok(T3A.includes(verified[0]?.sourceQuote ?? ""));
  });

  it("does not confirm an invented out-of-scope quote", () => {
    const verified = verifyOutOfScopeItems(
      [
        {
          id: "oos-x",
          value: "payments out of v1",
          sourceQuote: "payments out of v1",
        },
      ],
      T3A,
    );
    assert.notEqual(verified[0]?.status, "confirmed");
  });
});

describe("Round 3 job workspace storage", () => {
  it("rejects a corrupt workspace payload", () => {
    assert.equal(parseJobWorkspace("{not json"), null);
    assert.equal(parseJobWorkspace(JSON.stringify({ version: 2, jobs: [] })), null);
  });

  it("migrates a legacy draft into a job record", () => {
    const job = jobFromLegacyDraft({
      originalText: "Build a modern website quickly.",
      items: [
        {
          id: "item-1",
          field: "Deadline",
          value: "To be confirmed",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
        },
      ],
      savedAt: "2026-12-26T00:00:00.000Z",
    });
    assert.equal(job.title, "Migrated draft");
    assert.equal(job.status, "draft");
    assert.equal(job.replyTexts.length, 0);
  });

  it("creates an empty draft job", () => {
    const job = createEmptyJob("Cafe site");
    assert.equal(job.title, "Cafe site");
    assert.equal(job.status, "draft");
  });

  it("removes a job and selects a neighbor when the active job is deleted", () => {
    const first = createEmptyJob("Job 1");
    const second = createEmptyJob("Job 2");
    const third = createEmptyJob("Job 3");
    const next = removeJobFromWorkspace(
      {
        version: 1,
        activeJobId: second.id,
        jobs: [first, second, third],
        savedAt: "2026-12-26T00:00:00.000Z",
      },
      second.id
    );
    assert.deepEqual(
      next.jobs.map((job) => job.title),
      ["Job 1", "Job 3"]
    );
    assert.equal(next.activeJobId, third.id);
  });

  it("clears the active job when the last saved job is deleted", () => {
    const only = createEmptyJob("Job 1");
    const next = removeJobFromWorkspace(
      {
        version: 1,
        activeJobId: only.id,
        jobs: [only],
        savedAt: "2026-12-26T00:00:00.000Z",
      },
      only.id
    );
    assert.equal(next.jobs.length, 0);
    assert.equal(next.activeJobId, null);
  });
});

describe("Round 3 sign-off export", () => {
  it("includes quotes, edits, checklist, and out-of-scope", () => {
    const markdown = formatSignOffMarkdown({
      title: "Cafe site",
      status: "awaiting",
      originalText: T3A,
      replyTexts: ["Launch deadline is 20 July 2026."],
      items: [
        {
          id: "d1",
          field: "Deadline",
          value: "20 July 2026",
          status: "confirmed",
          sourceQuote: "Launch deadline is 20 July 2026",
          numbersOrDates: ["20 July 2026"],
          editedByUser: true,
        },
      ],
      checklist: [{ id: "c1", label: "Home page", checked: true }],
      outOfScope: [
        {
          id: "oos-1",
          value: "online ordering out of v1",
          status: "confirmed",
          sourceQuote: "keep online ordering out of v1",
        },
      ],
    });
    assert.match(markdown, /Cafe site/);
    assert.match(markdown, /Awaiting reply/);
    assert.match(markdown, /Edited by user/);
    assert.match(markdown, /Home page/);
    assert.match(markdown, /Out of scope/);
    assert.match(markdown, /online ordering out of v1/);
  });

  it("formats diff counts from engine fields", () => {
    assert.equal(
      formatDiffSummary({
        answered: 3,
        clarified: 1,
        conflicts: 1,
        stillOpen: 2,
      }),
      "3 answered · 1 clarified · 1 conflict · 2 still open",
    );
  });

  it("maps verified items back to raw reply proposals", () => {
    const raw = briefItemsToRaw([
      {
        id: "item-1",
        field: "Pages",
        value: "4 pages",
        status: "confirmed",
        sourceQuote: "4 pages",
        numbersOrDates: ["4"],
      },
    ]);
    assert.equal(raw[0]?.proposedStatus, "confirmed");
  });
});
