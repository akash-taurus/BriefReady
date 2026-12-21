"use client";

import { STATUS_LABELS, type Status } from "@/lib/types";
import { UI_COPY } from "@/lib/copy";

function StatusIcon({ status }: { status: Status }) {
  if (status === "confirmed") {
    return (
      <svg
        className="badge-icon"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      </svg>
    );
  }
  if (status === "unclear") {
    return (
      <svg
        className="badge-icon"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 2.4 14 13H2L8 2.4Z" />
        <path d="M8 6.4v3" />
        <circle cx="8" cy="11.2" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg
      className="badge-icon"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6.2 6.1a2 2 0 0 1 3.7 1c0 1.3-1.9 1.7-1.9 3" />
      <circle cx="8" cy="12.2" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`}>
      <StatusIcon status={status} />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export function EditedTag() {
  return (
    <span className="edited-tag">
      <svg
        className="badge-icon"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M11.3 2.5a1.5 1.5 0 0 1 2.1 2.1L5.2 12.8 2 13.6l.8-3.2 8.5-7.9Z" />
      </svg>
      <span>{UI_COPY.editedTag}</span>
    </span>
  );
}
