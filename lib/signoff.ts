/**
 * BriefReady — Sign-off Markdown export (K3c / SH3c)
 * Owner: Keshav Bhandari (Frontend), copy locked by Shikhar Gupta
 *
 * PDF is browser print / Save as PDF. This module only builds Markdown.
 */

import { UI_COPY, type ChecklistItem } from "./copy";
import {
  JOB_STATUS_LABELS,
  UNRESOLVED_VALUE,
  type BriefItem,
  type JobStatus,
  type OutOfScopeItem,
} from "./types";

function lineForItem(item: BriefItem): string {
  const edited = item.editedByUser ? ` [${UI_COPY.editedTag}]` : "";
  if (item.sourceQuote) {
    return `- ${item.field}: ${item.value} — "${item.sourceQuote}"${edited}`;
  }
  return `- ${item.field}: ${item.value}${edited}`;
}

export function formatSignOffMarkdown(params: {
  title: string;
  status: JobStatus;
  originalText: string;
  replyTexts: string[];
  items: BriefItem[];
  checklist: ChecklistItem[];
  outOfScope: OutOfScopeItem[];
}): string {
  const {
    title,
    status,
    originalText,
    replyTexts,
    items,
    checklist,
    outOfScope,
  } = params;

  const confirmed = items.filter((item) => item.status === "confirmed");
  const unclear = items.filter((item) => item.status === "unclear");
  const unresolved = items.filter(
    (item) => item.status === "missing" || item.status === "unverified",
  );

  const sections: string[] = [
    `# ${title.trim() || "Project brief"}`,
    "",
    `Status: ${JOB_STATUS_LABELS[status]}`,
    "",
    "This sign-off brief lists only quote-backed requirements. Unstated details stay To be confirmed.",
    "",
    "## Original request",
    "",
    originalText.trim() || "_No original request saved._",
  ];

  if (replyTexts.length > 0) {
    sections.push("", "## Client replies");
    replyTexts.forEach((reply, index) => {
      sections.push("", `### Reply ${index + 1}`, "", reply.trim());
    });
  }

  sections.push("", "## Confirmed");
  if (confirmed.length === 0) sections.push("", "- None yet.");
  else confirmed.forEach((item) => sections.push(lineForItem(item)));

  sections.push("", "## Unclear");
  if (unclear.length === 0) sections.push("", "- None.");
  else unclear.forEach((item) => sections.push(lineForItem(item)));

  sections.push("", "## To be confirmed");
  if (unresolved.length === 0) sections.push("", "- None.");
  else {
    unresolved.forEach((item) =>
      sections.push(`- ${item.field}: ${UNRESOLVED_VALUE}`),
    );
  }

  sections.push("", "## Deliverables checklist");
  if (checklist.length === 0) {
    sections.push("", "- [ ] Confirm final deliverables with client");
  } else {
    checklist.forEach((entry) => {
      const mark = entry.checked ? "x" : " ";
      const suffix = entry.editedByUser ? ` [${UI_COPY.editedTag}]` : "";
      sections.push(`- [${mark}] ${entry.label}${suffix}`);
    });
  }

  sections.push("", "## Out of scope");
  if (outOfScope.length === 0) {
    sections.push("", "- None stated.");
  } else {
    outOfScope.forEach((item) => {
      const edited = item.editedByUser ? ` [${UI_COPY.editedTag}]` : "";
      if (item.sourceQuote) {
        sections.push(`- ${item.value} — "${item.sourceQuote}"${edited}`);
      } else {
        sections.push(`- ${item.value}${edited}`);
      }
    });
  }

  sections.push(
    "",
    "Quotes prove verbatim words. Review meaning with the client before work starts.",
  );

  return sections.join("\n");
}

export function downloadTextFile(filename: string, contents: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const blob = new Blob([contents], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
