/**
 * Unit tests for Keshav's frontend helper modules:
 * - lib/highlight.ts (normalization, duplicate quotes, overlap resolution, vague lexicon)
 * - lib/storage.ts (shape validation, corrupt payload rejection, roundtrip)
 * - lib/copy.ts (SH1d locked templates, zero-gap state, edited tag preservation)
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  UI_COPY,
  buildDefaultChecklist,
  buildPrioritisedQuestions,
  formatBriefForCopy,
  formatQuestionsForCopy,
  inferQuestionReason,
} from "../lib/copy";
import {
  buildHighlightSegments,
  findQuoteOccurrences,
} from "../lib/highlight";
import { parseStoredDraft } from "../lib/storage";
import { UNRESOLVED_VALUE, type BriefItem } from "../lib/types";

describe("lib/highlight — SH1c deterministic locating", () => {
  it("locates quotes despite curly quotes, extra spaces, casing, and zero-width chars", () => {
    const raw =
      "We\u2019re building an \u201cArtisan   Roasters\u201d\u200B site with a   Contact  Form.";
    const occs = findQuoteOccurrences(
      raw,
      `we're building an "artisan roasters" site`
    );
    assert.equal(occs.length, 1);
    const sliced = raw.slice(occs[0].start, occs[0].end);
    assert.ok(sliced.includes("Artisan"));
    assert.ok(sliced.includes("Roasters"));
    assert.ok(sliced.includes("site"));
  });

  it("highlights ALL occurrences of duplicate quotes with occurrence numbers 1..N", () => {
    const raw =
      "Need a 5-page site with a contact form. Put the contact form on every page.";
    const items: BriefItem[] = [
      {
        id: "c1",
        field: "Feature: Contact form",
        value: "contact form",
        status: "confirmed",
        sourceQuote: "contact form",
        numbersOrDates: [],
      },
    ];
    const { segments, quoteMatchCounts } = buildHighlightSegments(raw, items);
    assert.equal(quoteMatchCounts.c1, 2);

    const linked = segments.filter(
      (s) => s.type === "mark" && s.span.itemId === "c1"
    );
    assert.equal(linked.length, 2);
    assert.equal(linked[0].type === "mark" && linked[0].span.occurrence, 1);
    assert.equal(linked[1].type === "mark" && linked[1].span.occurrence, 2);
    assert.equal(
      linked[0].type === "mark" && linked[0].span.totalOccurrences,
      2
    );
  });

  it("lets confirmed quote win over vague lexicon mark on overlap", () => {
    const raw = "Build a modern website quickly.";
    const items: BriefItem[] = [
      {
        id: "c1",
        field: "Deliverable: Website",
        value: "modern website",
        status: "confirmed",
        sourceQuote: "modern website",
        numbersOrDates: [],
      },
    ];
    const { segments } = buildHighlightSegments(raw, items, ["modern", "quickly"]);
    const marks = segments.filter((s) => s.type === "mark");
    assert.equal(marks.length, 2);
    assert.equal(marks[0].type === "mark" && marks[0].span.kind, "confirmed");
    assert.equal(marks[0].text, "modern website");
    assert.equal(marks[1].type === "mark" && marks[1].span.kind, "vague");
    assert.equal(marks[1].text, "quickly");
  });

  it("reconstructs exact originalText without losing or duplicating characters", () => {
    const raw =
      "Hi, please build a modern website quickly. Just a simple 5-page site with a contact form.";
    const items: BriefItem[] = [
      {
        id: "c1",
        field: "Pages",
        value: "5-page site",
        status: "confirmed",
        sourceQuote: "5-page site",
        numbersOrDates: ["5"],
      },
      {
        id: "u1",
        field: "Design style",
        value: "modern",
        status: "unclear",
        sourceQuote: "modern",
        numbersOrDates: [],
      },
    ];
    const { segments } = buildHighlightSegments(raw, items);
    const rebuilt = segments.map((s) => s.text).join("");
    assert.equal(rebuilt, raw);
  });
});

describe("lib/storage — K3a strict shape validation", () => {
  it("parses a valid stored draft cleanly", () => {
    const valid = JSON.stringify({
      originalText: "Build a modern website quickly.",
      savedAt: "2026-12-20T12:00:00.000Z",
      items: [
        {
          id: "u1",
          field: "Design style",
          value: "modern",
          status: "unclear",
          sourceQuote: "modern",
          numbersOrDates: [],
        },
        {
          id: "m1",
          field: "Pages",
          value: UNRESOLVED_VALUE,
          status: "missing",
          sourceQuote: null,
          numbersOrDates: [],
          editedByUser: true,
        },
      ],
      questions: ["How many pages do you need?"],
      checklist: [{ id: "chk-1", label: "Website", checked: false }],
    });
    const parsed = parseStoredDraft(valid);
    assert.ok(parsed);
    assert.equal(parsed.items.length, 2);
    assert.equal(parsed.questions?.length, 1);
  });

  it("rejects malformed JSON and invalid item shapes without throwing", () => {
    assert.equal(parseStoredDraft(null), null);
    assert.equal(parseStoredDraft("{not-json"), null);
    assert.equal(parseStoredDraft(JSON.stringify({ foo: "bar" })), null);
    assert.equal(
      parseStoredDraft(
        JSON.stringify({
          originalText: "hello world",
          savedAt: "2026-12-20T00:00:00Z",
          items: [
            {
              id: "bad-1",
              field: "Pages",
              value: "5",
              status: "invented-status",
              sourceQuote: null,
              numbersOrDates: [],
            },
          ],
        })
      ),
      null
    );
  });
});

describe("lib/copy — SH1d locked templates & microcopy", () => {
  it("formats WhatsApp/Email questions as plain numbered text with no markdown tables", () => {
    const output = formatQuestionsForCopy([
      "How many pages do you need?",
      "What is your target launch date?",
    ]);
    assert.equal(
      output,
      "Hi! Quick questions before we start:\n1. How many pages do you need?\n2. What is your target launch date?"
    );
    assert.ok(!output.includes("|"));
    assert.ok(!output.includes("**"));
  });

  it("returns exact zero-gap copy when there are no open questions", () => {
    assert.equal(formatQuestionsForCopy([]), UI_COPY.noOpenQuestions);
    assert.equal(
      UI_COPY.noOpenQuestions,
      "No open questions — ready to confirm scope."
    );
  });

  it("formats Copy Brief with [Edited by user] tag and checklist", () => {
    const items: BriefItem[] = [
      {
        id: "c1",
        field: "Pages",
        value: "6",
        status: "confirmed",
        sourceQuote: "5-page site",
        numbersOrDates: ["5"],
        editedByUser: true,
      },
      {
        id: "u1",
        field: "Design style",
        value: "modern",
        status: "unclear",
        sourceQuote: "modern",
        numbersOrDates: [],
      },
      {
        id: "m1",
        field: "Deadline",
        value: UNRESOLVED_VALUE,
        status: "missing",
        sourceQuote: null,
        numbersOrDates: [],
      },
    ];
    const checklist = buildDefaultChecklist(items);
    const brief = formatBriefForCopy({
      originalText: "Need a modern 5-page site.",
      items,
      checklist,
    });
    assert.ok(brief.startsWith("Project brief — Draft. Requires client review."));
    assert.ok(brief.includes("• Pages: 6 — “5-page site” [Edited by user]"));
    assert.ok(brief.includes("• Design style: modern — “modern”"));
    assert.ok(brief.includes("• Deadline: To be confirmed"));
    assert.ok(brief.includes("Deliverables checklist:"));
  });

  it("clears open questions once every unresolved item is edited by user", () => {
    const items: BriefItem[] = [
      {
        id: "m1",
        field: "Deadline",
        value: "30 June 2026",
        status: "missing",
        sourceQuote: null,
        numbersOrDates: [],
        editedByUser: true,
      },
    ];
    assert.deepEqual(
      buildPrioritisedQuestions(items, ["What is your deadline?"]),
      []
    );
  });

  it("tags unclear-sourced and vague-term questions as Unclear while unstated fields stay Missing", () => {
    const items: BriefItem[] = [
      {
        id: "u-design",
        field: "Design style",
        value: "modern, simple, clean, premium, loads fast",
        status: "unclear",
        sourceQuote:
          "Nothing too heavy\u2014just something simple, clean, and premium that loads fast",
        numbersOrDates: [],
      },
      {
        id: "u-deadline",
        field: "Deadline",
        value: "October",
        status: "unclear",
        sourceQuote: "October",
        numbersOrDates: [],
      },
      {
        id: "m-hosting",
        field: "Hosting / domain",
        value: UNRESOLVED_VALUE,
        status: "missing",
        sourceQuote: null,
        numbersOrDates: [],
      },
      {
        id: "m-budget",
        field: "Budget",
        value: UNRESOLVED_VALUE,
        status: "missing",
        sourceQuote: null,
        numbersOrDates: [],
      },
    ];
    const vagueTerms = ["modern", "simple", "clean", "premium", "fast"];

    assert.equal(
      inferQuestionReason(
        "Are there any specific design guidelines or brand colors you want applied beyond the terms modern, simple, clean, and premium?",
        items,
        vagueTerms
      ),
      "unclear"
    );
    assert.equal(
      inferQuestionReason(
        "What is the exact target launch date in October?",
        items,
        vagueTerms
      ),
      "unclear"
    );
    assert.equal(
      inferQuestionReason(
        "Do you have a preferred hosting provider or domain name already secured?",
        items,
        vagueTerms
      ),
      "missing"
    );
    assert.equal(
      inferQuestionReason(
        "What is your budget range for this website project?",
        items,
        vagueTerms
      ),
      "missing"
    );
  });
});
