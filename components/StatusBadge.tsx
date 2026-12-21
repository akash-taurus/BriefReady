"use client";

import { STATUS_LABELS, type Status } from "@/lib/types";
import { UI_COPY } from "@/lib/copy";

const STATUS_ICONS: Record<Status, string> = {
  confirmed: "✓",
  unclear: "⚠",
  missing: "?",
  unverified: "?",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`}>
      <span className="icon" aria-hidden="true">
        {STATUS_ICONS[status]}
      </span>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function EditedTag() {
  return <span className="edited-tag">{UI_COPY.editedTag}</span>;
}
