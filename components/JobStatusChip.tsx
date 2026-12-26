"use client";

import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/types";

export function JobStatusChip({ status }: { status: JobStatus }) {
  return (
    <span className={`job-chip job-chip-${status}`}>
      <span className="job-chip-icon" aria-hidden="true">
        {status === "confirmed" ? "✓" : status === "awaiting" ? "◷" : "✎"}
      </span>
      <span>{JOB_STATUS_LABELS[status]}</span>
    </span>
  );
}
