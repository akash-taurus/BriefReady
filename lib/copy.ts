/**
 * BriefReady — Locked copy templates & microcopy (SH1d / K2d)
 * Owner: Keshav Bhandari (Frontend Lead), following Shikhar Gupta's 04-copy-templates.md
 *
 * Output strings are strictly plain text: numbered, no markdown tables, no bold.
 */

import { UNRESOLVED_VALUE, type BriefItem } from "./types";

/** Locked UI strings from design-system/04-copy-templates.md */
export const UI_COPY = {
  tooShort:
    "Please paste a little more detail (at least a sentence or two) — then analyze.",
  tooLong: "That message is too long. Please trim it and try again.",
  retryBanner:
    "We couldn't analyze that just now. Your message is still here — retry when you are ready.",
  processingStep1: "Extracting…",
  processingStep2: "Verifying…",
  unresolvedValue: UNRESOLVED_VALUE,
  editedTag: "Edited by user",
  noOpenQuestions: "No open questions — ready to confirm scope.",
  copied: "Copied",
  missingPulse: "To be confirmed",
  replyTooShort:
    "Paste a little more of the client reply (at least a sentence) — then re-analyze.",
  txtFail:
    "That .txt file could not be read. Paste the chat instead, or try another export.",
  txtTruncated:
    "This export was longer than 12,000 characters, so the latest messages were kept.",
  exportFail: "The sign-off file could not be downloaded. Try print instead.",
  noJobs: "No saved jobs yet. Analyze a request to start the first job.",
  replyPanelTitle: "Paste the client reply",
  replyPanelHint:
    "Missing items become Confirmed only when the reply contains a verbatim quote.",
  reanalyzeReply: "Re-analyze reply",
  addScopeMessage: "Add later client message",
  keepCurrent: "Keep current",
  acceptReply: "Accept reply",
  downloadMarkdown: "Download Markdown",
  printSignOff: "Print / Save as PDF",
  uploadTxt: "Upload .txt",
  newJob: "New job",
  savedJobs: "Saved jobs",
  deleteJob: "Delete job",
  deleteJobConfirm: (title: string) =>
    `Delete "${title}"? This removes the saved brief from this browser.`,
  renameJob: "Rename",
  outOfScopeHeading: "Out of scope",
  outOfScopeEmpty: "No out-of-scope lines stated.",
} as const;

export function formatDiffSummary(diff: {
  answered: number;
  clarified: number;
  conflicts: number;
  stillOpen: number;
}): string {
  return `${diff.answered} answered · ${diff.clarified} clarified · ${diff.conflicts} conflict · ${diff.stillOpen} still open`;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  editedByUser?: boolean;
}

/**
 * Generates initial deliverables checklist items from verified brief items.
 * Never fabricates deliverables from unresolved (Missing / Unverified) fields.
 */
export function buildDefaultChecklist(items: BriefItem[]): ChecklistItem[] {
  const result: ChecklistItem[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (item.status === "missing" || item.status === "unverified") continue;
    const isDeliverableOrScope =
      /^(deliverable|feature|pages|platform|deployment|scope)/i.test(
        item.field
      );
    if (!isDeliverableOrScope) continue;

    const cleanValue = item.value.trim();
    if (!cleanValue || cleanValue === UNRESOLVED_VALUE) continue;

    const label =
      item.field.includes(":") && cleanValue.toLowerCase() !== item.field.toLowerCase()
        ? `${cleanValue}`
        : `${item.field}: ${cleanValue}`;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      id: `chk-${item.id}`,
      label,
      checked: false,
    });
  }

  return result;
}

function questionForUnresolvedField(field: string): string {
  switch (field.toLowerCase()) {
    case "pages":
    case "pages / screens":
      return "How many pages or screens do you need, and which ones?";
    case "deadline":
    case "timeline":
      return "What target launch date or deadline should we plan for?";
    case "budget":
      return "What budget range should this project stay within?";
    case "content owner":
    case "content / copy":
      return "Who will provide the final text copy, logo, and images (and by when)?";
    case "definition of done":
      return "What should be live and working for us to call this finished?";
    case "target audience":
      return "Who is the main audience for this project?";
    default:
      return `Could you confirm the details for ${field.toLowerCase()}?`;
  }
}

/**
 * Computes prioritised client questions from unclear + missing/unverified items.
 * Preserves server-supplied `apiQuestions` when they match unresolved items,
 * and falls back cleanly if the user edits unresolved items inline.
 */
export function buildPrioritisedQuestions(
  items: BriefItem[],
  apiQuestions: string[]
): string[] {
  const unclear = items.filter((item) => item.status === "unclear" && !item.editedByUser);
  const missing = items.filter(
    (item) => (item.status === "missing" || item.status === "unverified") && !item.editedByUser
  );

  // If the user resolved everything via inline editing, clear open questions.
  if (unclear.length === 0 && missing.length === 0) {
    return [];
  }

  // If no unresolved item has been manually resolved and backend provided questions,
  // use backend's prioritised list directly (deduplicated & trimmed).
  const hasEditedUnresolved = items.some(
    (item) =>
      item.editedByUser &&
      (item.status === "unclear" ||
        item.status === "missing" ||
        item.status === "unverified")
  );
  if (!hasEditedUnresolved && apiQuestions.length > 0) {
    const unique = Array.from(
      new Set(apiQuestions.map((q) => q.trim()).filter(Boolean))
    );
    const seenTopics = new Set<string>();
    return unique.filter((question) => {
      const normalized = question.toLowerCase();
      const topic = /\b(content|copy|assets?|photos?|images?|logo)\b/.test(normalized)
        ? "content"
        : /\b(mobile|responsive)\b/.test(normalized)
          ? "mobile"
          : /\b(deadline|timeline|launch)\b/.test(normalized)
            ? "deadline"
            : /\b(budget|price|cost)\b/.test(normalized)
              ? "budget"
              : /\b(hosting|domain)\b/.test(normalized)
                ? "hosting"
                : /\b(pages?|screens?)\b/.test(normalized)
                  ? "pages"
                  : /\b(design|style)\b/.test(normalized)
                    ? "design"
                    : /\b(purpose|goals?|objectives?|achieve)\b/.test(normalized)
                      ? "purpose"
                      : /\b(features?|integrations?)\b/.test(normalized)
                        ? "features"
                        : null;
      if (!topic) return true;
      if (seenTopics.has(topic)) return false;
      seenTopics.add(topic);
      return true;
    });
  }

  // Recompute cleanly after edits: Missing/Unverified first, then Unclear.
  const questions: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (q: string) => {
    const trimmed = q.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) return;
    seen.add(key);
    questions.push(trimmed);
  };

  for (const item of missing) {
    pushUnique(questionForUnresolvedField(item.field));
  }
  for (const item of unclear) {
    if (item.sourceQuote) {
      pushUnique(
        `You wrote "${item.sourceQuote}" — what does that mean concretely for ${item.field.toLowerCase()}?`
      );
    } else {
      pushUnique(
        `Could you clarify what you have in mind for ${item.field.toLowerCase()}?`
      );
    }
  }
  return questions;
}

/**
 * Formats Copy for WhatsApp / Email (SH1d section 1):
 * plain numbered text, no markdown tables, no bold.
 */
export function formatQuestionsForCopy(questions: string[]): string {
  const cleaned = questions.map((q) => q.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return UI_COPY.noOpenQuestions;
  }
  const lines = ["Hi! Quick questions before we start:"];
  cleaned.forEach((question, index) => {
    lines.push(`${index + 1}. ${question}`);
  });
  return lines.join("\n");
}

function formatBriefLine(item: BriefItem, includeQuote: boolean): string {
  const editedSuffix = item.editedByUser ? ` [${UI_COPY.editedTag}]` : "";
  if (includeQuote && item.sourceQuote) {
    return `• ${item.field}: ${item.value} — “${item.sourceQuote}”${editedSuffix}`;
  }
  return `• ${item.field}: ${item.value}${editedSuffix}`;
}

/**
 * Formats Copy Brief (SH1d section 2) as plain text with edited tags preserved.
 */
export function formatBriefForCopy(params: {
  originalText: string;
  items: BriefItem[];
  checklist: ChecklistItem[];
}): string {
  const { originalText, items, checklist } = params;
  const confirmed = items.filter((item) => item.status === "confirmed");
  const unclear = items.filter((item) => item.status === "unclear");
  const unresolved = items.filter(
    (item) => item.status === "missing" || item.status === "unverified"
  );

  const sections: string[] = [
    "Project brief — Draft. Requires client review.",
    "",
    "Original request:",
    originalText.trim(),
    "",
    "Confirmed:",
  ];

  if (confirmed.length === 0) {
    sections.push("• None yet.");
  } else {
    confirmed.forEach((item) => sections.push(formatBriefLine(item, true)));
  }

  sections.push("", "Unclear:");
  if (unclear.length === 0) {
    sections.push("• None.");
  } else {
    unclear.forEach((item) => sections.push(formatBriefLine(item, true)));
  }

  sections.push("", "To be confirmed:");
  if (unresolved.length === 0) {
    sections.push("• None.");
  } else {
    unresolved.forEach((item) => sections.push(formatBriefLine(item, false)));
  }

  sections.push("", "Deliverables checklist:");
  if (checklist.length === 0) {
    sections.push("- [ ] Confirm final deliverables with client");
  } else {
    checklist.forEach((entry) => {
      const mark = entry.checked ? "x" : " ";
      const suffix = entry.editedByUser ? ` [${UI_COPY.editedTag}]` : "";
      sections.push(`- [${mark}] ${entry.label}${suffix}`);
    });
  }

  return sections.join("\n");
}
