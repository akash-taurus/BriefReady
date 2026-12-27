import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPrioritisedQuestions, formatDiffSummary } from "../lib/copy";
import { extractOutOfScopeCandidates } from "../lib/outOfScopeExtract";
import { briefItemsToRaw } from "../lib/replyItems";
import { SAMPLE_SCOPE_ADDITION_REPLY } from "../lib/samples";
import { formatSignOffMarkdown } from "../lib/signoff";
import {
  createEmptyJob,
  jobFromLegacyDraft,
  parseJobWorkspace,
  removeJobFromWorkspace,
} from "../lib/storage";
import {
  diffBrief,
  verifyOutOfScopeItems,
} from "../lib/verification";
import { isLikelyBinaryBytes, parseWhatsAppExport } from "../lib/whatsapp";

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

  it("handles empty, binary, and plain untimestamped .txt files safely", () => {
    const empty = parseWhatsAppExport("   \n  ");
    assert.ok(empty.error);

    const binaryText = parseWhatsAppExport("PNG\u0000\u0001\u0002binary");
    assert.ok(binaryText.error);
    assert.equal(
      isLikelyBinaryBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])),
      true
    );
    assert.equal(
      isLikelyBinaryBytes(new TextEncoder().encode("Need a 5-page cafe website.")),
      false
    );

    const plain = parseWhatsAppExport("Build a 5-page site.\nLaunch by 30 June.");
    assert.equal(plain.error, null);
    assert.equal(plain.truncated, false);
    assert.match(plain.text, /Build a 5-page site/);
    assert.match(plain.text, /Launch by 30 June/);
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

  it("persists and validates active replyDiff with conflict state and repairs orphaned activeJobId", () => {
    const job = createEmptyJob("Cafe site");
    job.originalText = "Build a website.";
    job.replyTexts = ["Launch deadline is 20 July 2026."];
    job.replyDraft = "Launch deadline is 20 July 2026.";
    job.replyDiff = {
      replyText: "Launch deadline is 20 July 2026.",
      rows: [
        {
          itemId: "deadline-1",
          field: "Deadline",
          kind: "conflict",
          beforeValue: "15 August 2026",
          afterValue: "20 July 2026",
          beforeStatus: "missing",
          afterStatus: "confirmed",
          replyQuote: "Launch deadline is 20 July 2026.",
          conflictNote: "You set 15 August 2026 — client reply says 20 July 2026",
          editedByUser: true,
        },
      ],
      answered: 0,
      clarified: 0,
      conflicts: 1,
      stillOpen: 0,
      items: [
        {
          id: "deadline-1",
          field: "Deadline",
          value: "15 August 2026",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
          editedByUser: true,
        },
      ],
      outOfScope: [],
    };

    const parsed = parseJobWorkspace(
      JSON.stringify({
        version: 1,
        activeJobId: "missing-id",
        jobs: [job],
        savedAt: "2026-12-27T00:00:00.000Z",
      })
    );
    assert.ok(parsed);
    assert.equal(parsed.activeJobId, job.id);
    assert.equal(parsed.jobs[0]?.replyDiff?.conflicts, 1);
    assert.equal(parsed.jobs[0]?.replyDiff?.rows[0]?.kind, "conflict");

    const corruptDiff = parseJobWorkspace(
      JSON.stringify({
        version: 1,
        activeJobId: job.id,
        jobs: [{ ...job, replyDiff: { ...job.replyDiff, conflicts: -1 } }],
        savedAt: "2026-12-27T00:00:00.000Z",
      })
    );
    assert.equal(corruptDiff, null);
  });

  it("handles repeated diffBrief calls with the same reply idempotently without duplicating items or outOfScope", () => {
    const reply =
      "We need 4 pages: Home, Menu, About, Contact. Add a blog section. Keep online ordering out of v1.";
    const rawReply = [
      {
        id: "r-pages",
        field: "Pages",
        value: "4 pages: Home, Menu, About, Contact",
        proposedStatus: "confirmed" as const,
        sourceQuote: "4 pages: Home, Menu, About, Contact",
        numbersOrDates: ["4"],
      },
      {
        id: "r-blog",
        field: "Feature: Blog",
        value: "blog section",
        proposedStatus: "confirmed" as const,
        sourceQuote: "blog section",
        numbersOrDates: [],
      },
    ];
    const replyOutOfScope = [
      {
        id: "oos-1",
        value: "Keep online ordering out of v1",
        sourceQuote: "Keep online ordering out of v1",
      },
    ];
    const first = diffBrief(
      [
        {
          id: "pages-1",
          field: "Pages",
          value: "To be confirmed",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
        },
      ],
      rawReply,
      reply,
      { existingOutOfScope: [], replyOutOfScope }
    );
    const second = diffBrief(first.items, rawReply, reply, {
      existingOutOfScope: first.outOfScope,
      replyOutOfScope,
    });
    assert.equal(second.items.length, first.items.length);
    assert.equal(second.outOfScope.length, first.outOfScope.length);
    assert.equal(second.answered, 0);
    assert.equal(second.conflicts, 0);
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

  it("diffs SAMPLE_SCOPE_ADDITION_REPLY on a confirmed job without overwriting edited items", () => {
    const existing = [
      {
        id: "deadline-1",
        field: "Deadline",
        value: "15 August 2026",
        status: "confirmed" as const,
        sourceQuote: "Launch deadline is 20 July 2026",
        numbersOrDates: ["20 July 2026"],
        editedByUser: true,
      },
    ];
    const diff = diffBrief(
      existing,
      [
        {
          id: "add-ordering",
          field: "Feature: Online ordering",
          value: "online ordering",
          proposedStatus: "confirmed",
          sourceQuote: "online ordering",
          numbersOrDates: [],
        },
        {
          id: "add-blog",
          field: "Feature: Weekly blog",
          value: "weekly blog section",
          proposedStatus: "confirmed",
          sourceQuote: "weekly blog section",
          numbersOrDates: [],
        },
      ],
      SAMPLE_SCOPE_ADDITION_REPLY,
      { jobStatus: "confirmed" }
    );
    assert.equal(diff.conflicts, 0);
    assert.equal(diff.items.find((i) => i.id === "deadline-1")?.value, "15 August 2026");
    assert.equal(diff.items.find((i) => i.id === "deadline-1")?.editedByUser, true);
    const added = diff.rows.filter((r) => r.kind === "added");
    assert.equal(added.length, 2);
    assert.equal(diff.items.length, 3);
  });

  it("preserves manually edited missing item values and Edited by user tag in formatSignOffMarkdown", () => {
    const markdown = formatSignOffMarkdown({
      title: "Bakery Site",
      status: "draft",
      originalText: "Build a bakery site.",
      replyTexts: [],
      items: [
        {
          id: "budget-1",
          field: "Budget",
          value: "₹35,000 fixed",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
          editedByUser: true,
        },
      ],
      checklist: [],
      outOfScope: [],
    });
    assert.match(markdown, /- Budget: ₹35,000 fixed \[Edited by user\]/);
    assert.equal(markdown.includes("- Budget: To be confirmed"), false);
  });

  it("builds prioritised questions strictly from remaining open items after T10 reply diff", () => {
    const reply =
      "We need 4 pages: Home, Menu, About, Contact. Launch deadline is 20 July 2026.";
    const diff = diffBrief(
      [
        {
          id: "p1",
          field: "Pages",
          value: "To be confirmed",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
        },
        {
          id: "d1",
          field: "Deadline",
          value: "To be confirmed",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
        },
        {
          id: "b1",
          field: "Budget",
          value: "To be confirmed",
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
        },
      ],
      [
        {
          id: "rp",
          field: "Pages",
          value: "4 pages: Home, Menu, About, Contact",
          proposedStatus: "confirmed",
          sourceQuote: "We need 4 pages: Home, Menu, About, Contact.",
          numbersOrDates: ["4"],
        },
        {
          id: "rd",
          field: "Deadline",
          value: "20 July 2026",
          proposedStatus: "confirmed",
          sourceQuote: "Launch deadline is 20 July 2026.",
          numbersOrDates: ["20 July 2026"],
        },
      ],
      reply
    );
    const questions = buildPrioritisedQuestions(diff.items, []);
    assert.equal(questions.length, 1);
    assert.match(questions[0] ?? "", /budget/i);
  });
});
