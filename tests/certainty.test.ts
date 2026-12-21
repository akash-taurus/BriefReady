import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runHeuristic } from "@/lib/heuristic";
import { UNRESOLVED_VALUE, type ExtractionResult, type RawBriefItem } from "@/lib/types";
import { verify, verifyItem } from "@/lib/verification";

function makeItem(overrides: Partial<RawBriefItem>): RawBriefItem {
  return {
    id: "item-1",
    field: "Scope item",
    value: "Example",
    proposedStatus: "confirmed",
    sourceQuote: null,
    numbersOrDates: [],
    ...overrides,
  };
}

describe("certainty calibration (quote exists != semantic commitment)", () => {
  it("tentative paid ads are Unclear, never Confirmed (P0)", () => {
    const text = "We are considering paid advertisements on social media for the clinic website.";
    const item = verifyItem(
      makeItem({
        field: "Feature: Paid advertising",
        value: "Considering paid advertising on social media",
        proposedStatus: "confirmed",
        sourceQuote: "considering paid advertisements on social media",
      }),
      text
    );
    assert.equal(item.status, "unclear");
    assert.equal(item.sourceQuote, "considering paid advertisements on social media");
  });

  it("committed paid ads stay Confirmed", () => {
    const text = "We will run paid advertisements on social media every month.";
    const item = verifyItem(
      makeItem({
        field: "Feature: Paid advertising",
        value: "Paid advertisements on social media",
        proposedStatus: "confirmed",
        sourceQuote: "will run paid advertisements on social media",
      }),
      text
    );
    assert.equal(item.status, "confirmed");
  });

  it("approximate deadlines are Unclear; firm deadlines stay Confirmed (P1)", () => {
    const approx = verifyItem(
      makeItem({
        field: "Deadline",
        value: "around 15 August",
        proposedStatus: "confirmed",
        sourceQuote: "launch preferably around 15 August",
        numbersOrDates: ["15"],
      }),
      "We would like to launch preferably around 15 August."
    );
    assert.equal(approx.status, "unclear");

    const firm = verifyItem(
      makeItem({
        field: "Deadline",
        value: "by 30 June",
        proposedStatus: "confirmed",
        sourceQuote: "by 30 June",
        numbersOrDates: ["30"],
      }),
      "Please launch by 30 June."
    );
    assert.equal(firm.status, "confirmed");

    const relative = verifyItem(
      makeItem({
        field: "Deadline",
        value: "within 45 days",
        proposedStatus: "confirmed",
        sourceQuote: "launch within 45 days",
        numbersOrDates: ["45"],
      }),
      "We would like to launch within 45 days."
    );
    assert.equal(relative.status, "confirmed");
  });

  it("inferred audiences are Unclear; explicitly stated audiences stay Confirmed (P1)", () => {
    const inferred = verifyItem(
      makeItem({
        field: "Target audience",
        value: "Small business owners",
        proposedStatus: "confirmed",
        sourceQuote: "website for my business",
      }),
      "I need a website for my business."
    );
    assert.equal(inferred.status, "unclear");

    const explicit = verifyItem(
      makeItem({
        field: "Target audience",
        value: "Small businesses",
        proposedStatus: "confirmed",
        sourceQuote: "for small businesses",
      }),
      "Build a website for small businesses."
    );
    assert.equal(explicit.status, "confirmed");
  });

  it("heuristic: tentative paid ads are extracted as Unclear, committed ads Confirmed", () => {
    const tentative = "We are considering paid advertisements on social media.";
    const t = verify(runHeuristic(tentative), tentative);
    assert.equal(t.items.find((i) => i.field === "Feature: Paid advertising")?.status, "unclear");

    const committed = "We will run paid advertisements on social media every month.";
    const c = verify(runHeuristic(committed), committed);
    assert.equal(c.items.find((i) => i.field === "Feature: Paid advertising")?.status, "confirmed");
  });

  it("heuristic: tentative feature mentions stay Unclear", () => {
    const text = "We are considering a blog and payments later. The site is a 5-page website by 30 June.";
    const verified = verify(runHeuristic(text), text);
    const blog = verified.items.find((i) => i.field === "Feature: Blog");
    const payments = verified.items.find((i) => i.field === "Feature: Payments");
    assert.equal(blog?.status, "unclear");
    assert.equal(payments?.status, "unclear");
  });

  it("wrapper drops generic Target audience when purpose is already stated (P2)", () => {
    const text = "I want a website that helps potential customers contact us. Budget is $1000.";
    const extraction: ExtractionResult = {
      items: [
        { id: "1", field: "Purpose / contact goal", value: "Helps potential customers contact us", proposedStatus: "confirmed", sourceQuote: "helps potential customers contact us", numbersOrDates: [] },
        { id: "2", field: "Target audience", value: UNRESOLVED_VALUE, proposedStatus: "missing", sourceQuote: null, numbersOrDates: [] },
      ],
      vagueTerms: [],
      missingFields: ["Target audience"],
      questions: ["Who is the target audience for this project?"],
    };
    const verified = verify(extraction, text);
    assert.equal(verified.items.some((i) => i.field === "Target audience"), false);
    assert.equal(verified.missingFields.includes("Target audience"), false);
    assert.equal(verified.questions.some((q) => /target audience/i.test(q)), false);
    assert.equal(verified.items.find((i) => i.field === "Purpose / contact goal")?.status, "confirmed");
  });

  it("fallback questions prioritise deadline blockers over design polish (P2)", () => {
    const text = "Build a website. The look should feel modern.";
    const extraction: ExtractionResult = {
      items: [
        { id: "1", field: "Design style", value: "modern", proposedStatus: "unclear", sourceQuote: "feel modern", numbersOrDates: [] },
        { id: "2", field: "Deadline", value: UNRESOLVED_VALUE, proposedStatus: "missing", sourceQuote: null, numbersOrDates: [] },
        { id: "3", field: "Budget", value: UNRESOLVED_VALUE, proposedStatus: "missing", sourceQuote: null, numbersOrDates: [] },
      ],
      vagueTerms: ["modern"],
      missingFields: ["Deadline", "Budget", "Design style"],
      questions: [],
    };
    const verified = verify(extraction, text);
    assert.match(verified.questions[0] ?? "", /deadline|launch date/i);
    assert.ok(verified.questions.some((q) => /budget/i.test(q)));
    assert.ok(verified.questions.some((q) => /design/i.test(q)));
  });
});
