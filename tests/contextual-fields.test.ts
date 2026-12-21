import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runHeuristic } from "@/lib/heuristic";
import { detectProjectType } from "@/lib/projectType";
import { UNRESOLVED_VALUE, type ExtractionResult } from "@/lib/types";
import { verify } from "@/lib/verification";

const REVIEWER_WEBSITE_INPUT =
  "I need a website for my business. I want something simple that explains what we do and helps potential customers contact us. We have a budget of around \u20B950,000 and would like to launch within 45 days. I already have a logo and some photographs, but I haven't prepared the website content yet. I also want the website to look good on mobile devices.";

describe("detectProjectType()", () => {
  it("classifies by the deliverable asked for, not passing asset mentions", () => {
    assert.equal(detectProjectType(REVIEWER_WEBSITE_INPUT), "website");
    assert.equal(detectProjectType("We need a branding project: logo design and brand guidelines."), "branding");
    assert.equal(detectProjectType("We want a marketing campaign to generate leads."), "marketing");
    assert.equal(detectProjectType("We need business consultation to improve sales."), "consultation");
    assert.equal(detectProjectType("Build a mobile app for booking classes."), "app");
  });
});

describe("context-aware heuristic fields", () => {
  it("reviewer website input: stated facts confirmed, only genuine gaps missing", () => {
    assert.equal(detectProjectType(REVIEWER_WEBSITE_INPUT), "website");
    const verified = verify(runHeuristic(REVIEWER_WEBSITE_INPUT), REVIEWER_WEBSITE_INPUT);
    const byField = (field: string) => verified.items.find((i) => i.field === field);

    // Stated facts must be extracted (not buried as generic missing fields)
    assert.equal(byField("Purpose / contact goal")?.status, "confirmed");
    assert.equal(byField("Assets available")?.status, "confirmed");
    assert.match(byField("Assets available")?.sourceQuote ?? "", /logo/);
    assert.equal(byField("Content status")?.status, "confirmed");
    assert.equal(byField("Mobile experience")?.status, "confirmed");
    assert.equal(byField("Budget")?.status, "confirmed");
    assert.equal(byField("Deadline")?.status, "confirmed");

    // Generic template must NOT fire: audience is implied by "potential customers"
    assert.equal(verified.missingFields.includes("Target audience"), false);
    assert.equal(verified.questions.some((q) => /target audience/i.test(q)), false);
    // Genuinely missing website decisions remain:
    assert.ok(verified.missingFields.includes("Pages"));
    assert.ok(verified.missingFields.includes("Hosting / domain"));
    // Content question is contextualised by the not-prepared statement:
    assert.ok(verified.questions.some((q) => /prepare the website content/i.test(q)));
  });

  it("branding project: no Pages/Content owner generic fields", () => {
    const text = "We need a branding project: logo design and brand guidelines. The look should feel premium. Our audience is young founders.";
    assert.equal(detectProjectType(text), "branding");
    const verified = verify(runHeuristic(text), text);
    assert.equal(verified.items.find((i) => i.field === "Brand deliverables")?.status, "confirmed");
    assert.equal(verified.missingFields.includes("Pages"), false);
    assert.equal(verified.missingFields.includes("Content owner"), false);
    assert.ok(verified.missingFields.includes("Deadline"));
    assert.ok(verified.missingFields.includes("Budget"));
  });

  it("marketing project: platforms/objectives missing, no Pages", () => {
    const text = "We want a marketing campaign to generate leads for our coaching courses. Budget is 80000 rupees.";
    assert.equal(detectProjectType(text), "marketing");
    const verified = verify(runHeuristic(text), text);
    assert.equal(verified.items.find((i) => i.field === "Campaign objectives")?.status, "confirmed");
    assert.ok(verified.missingFields.includes("Platforms / channels"));
    assert.ok(verified.missingFields.includes("Offer / message"));
    assert.equal(verified.missingFields.includes("Pages"), false);
  });

  it("consultation project: objectives/challenges/metrics, no website template", () => {
    const text = "We need business consultation to improve sales. We are struggling with slow processes and lost leads.";
    assert.equal(detectProjectType(text), "consultation");
    const verified = verify(runHeuristic(text), text);
    assert.equal(verified.items.find((i) => i.field === "Business objectives")?.status, "confirmed");
    assert.equal(verified.items.find((i) => i.field === "Current challenges")?.status, "confirmed");
    assert.ok(verified.missingFields.includes("Success metrics"));
    assert.equal(verified.missingFields.includes("Pages"), false);
    assert.equal(verified.missingFields.includes("Content owner"), false);
  });
});

describe("verify() context-aware missing-field policy", () => {
  it("drops irrelevant missing Pages fields/questions for branding, keeps stated facts", () => {
    const text = "We need branding: logo design and brand guidelines for our coffee brand.";
    const extraction: ExtractionResult = {
      items: [
        { id: "1", field: "Pages", value: UNRESOLVED_VALUE, proposedStatus: "missing", sourceQuote: null, numbersOrDates: [] },
        { id: "2", field: "Deadline", value: UNRESOLVED_VALUE, proposedStatus: "missing", sourceQuote: null, numbersOrDates: [] },
        { id: "3", field: "Brand deliverables", value: "logo design and brand guidelines", proposedStatus: "confirmed", sourceQuote: "logo design and brand guidelines", numbersOrDates: [] },
      ],
      vagueTerms: [],
      missingFields: ["Pages", "Deadline"],
      questions: ["How many pages should the website have?", "What is the target deadline?"],
    };
    const verified = verify(extraction, text);
    assert.equal(verified.items.some((i) => i.field === "Pages"), false);
    assert.deepEqual(verified.missingFields, ["Deadline"]);
    assert.equal(verified.questions.some((q) => /pages/i.test(q)), false);
    assert.ok(verified.questions.some((q) => /deadline/i.test(q)));
    assert.equal(verified.items.find((i) => i.field === "Brand deliverables")?.status, "confirmed");
  });

  it("does not duplicate a clarification already covered by a provider question", () => {
    const text = "I want the website to look good on mobile devices.";
    const extraction: ExtractionResult = {
      items: [
        { id: "1", field: "Feature: Mobile experience", value: "look good on mobile devices", proposedStatus: "unclear", sourceQuote: "look good on mobile devices", numbersOrDates: [] },
      ],
      vagueTerms: ["good"],
      missingFields: [],
      questions: ["What specific mobile experience or design standards do you expect?"],
    };
    const verified = verify(extraction, text);
    assert.equal(verified.items[0]?.status, "unclear");
    assert.equal(
      verified.questions.filter((question) => /mobile/i.test(question)).length,
      1,
    );
    assert.equal(
      verified.questions[0],
      "What specific mobile experience or design standards do you expect?",
    );
    assert.equal(
      verified.items.find((item) => item.field === "Pages")?.status,
      "missing",
    );
  });
});
