"use client";

import type { ChecklistItem } from "@/lib/copy";
import { formatSignOffMarkdown } from "@/lib/signoff";
import type { BriefItem, JobStatus, OutOfScopeItem } from "@/lib/types";

interface SignOffPrintProps {
  title: string;
  status: JobStatus;
  originalText: string;
  replyTexts: string[];
  items: BriefItem[];
  checklist: ChecklistItem[];
  outOfScope: OutOfScopeItem[];
}

export function SignOffPrint(props: SignOffPrintProps) {
  const markdown = formatSignOffMarkdown(props);
  return (
    <article className="signoff-print" aria-hidden="true">
      <pre>{markdown}</pre>
    </article>
  );
}
