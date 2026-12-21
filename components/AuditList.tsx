"use client";

import type { RefObject } from "react";
import type { BriefItem } from "@/lib/types";
import { EditedTag, StatusBadge } from "./StatusBadge";

interface AuditListProps {
  items: BriefItem[];
  activeId: string | null;
  peekId: string | null;
  pulseId: string | null;
  quoteMatchCounts: Record<string, number>;
  cardRefs: RefObject<Record<string, HTMLElement | null>>;
  onSelectItem: (item: BriefItem) => void;
  onPeekItem: (id: string | null) => void;
  onSwitchToEdit: () => void;
}

export function AuditList({
  items,
  activeId,
  peekId,
  pulseId,
  quoteMatchCounts,
  cardRefs,
  onSelectItem,
  onPeekItem,
  onSwitchToEdit,
}: AuditListProps) {
  const confirmed = items.filter((item) => item.status === "confirmed");
  const unclear = items.filter((item) => item.status === "unclear");
  const unresolved = items.filter(
    (item) => item.status === "missing" || item.status === "unverified"
  );

  const renderCard = (item: BriefItem, staggerIndex = 0) => {
    const isActive = activeId === item.id;
    const isPeek = peekId === item.id && !isActive;
    const isPulse = pulseId === item.id;
    const isUnresolved =
      item.status === "missing" || item.status === "unverified";
    const matchCount = quoteMatchCounts[item.id] ?? 0;

    return (
      <article
        key={item.id}
        ref={(el) => {
          cardRefs.current[item.id] = el;
        }}
        data-item-id={item.id}
        tabIndex={0}
        style={{ animationDelay: `${Math.min(staggerIndex, 6) * 45}ms` }}
        className={`audit-card${isActive ? " active" : ""}${
          isPeek ? " peek" : ""
        }${isPulse ? " pulse" : ""}`}
        onClick={() => onSelectItem(item)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectItem(item);
          }
        }}
        onMouseEnter={() => onPeekItem(item.id)}
        onMouseLeave={() => onPeekItem(null)}
        onFocus={() => onPeekItem(item.id)}
        onBlur={() => onPeekItem(null)}
        aria-label={`${item.field}: ${item.value} (${item.status})${
          item.editedByUser ? ", Edited by user" : ""
        }`}
      >
        <div className="audit-card-top">
          <div className="audit-field-row">
            <span className="audit-field">{item.field}</span>
            {item.editedByUser && <EditedTag />}
          </div>
          <StatusBadge status={item.status} />
        </div>

        <p className={`audit-value${isUnresolved ? " unresolved" : ""}`}>
          {item.value}
        </p>

        {!isUnresolved && item.sourceQuote && matchCount > 0 && (
          <p
            className={`quote-exhibit${
              item.status === "unclear" ? " vague" : ""
            }`}
          >
            <span className="who">Quote found in request</span>“{item.sourceQuote}”
          </p>
        )}

        {!isUnresolved && item.sourceQuote && matchCount === 0 && (
          <p className="quote-exhibit notfound">
            <span className="who">Quote not found in request</span>“
            {item.sourceQuote}”
          </p>
        )}

        <div className="audit-card-foot">
          <span className="duplicate-hint">
            {isUnresolved
              ? "No verbatim quote — ask client to confirm"
              : matchCount > 1
              ? `Quote appears ${matchCount}× — activates first match`
              : "Click or press Enter to locate quote"}
          </span>
          <button
            type="button"
            className="btn ghost sm"
            onClick={(e) => {
              e.stopPropagation();
              onSwitchToEdit();
            }}
          >
            Edit
          </button>
        </div>
      </article>
    );
  };

  return (
    <div>
      <h2 className="group-header" id="group-confirmed">
        <span>
          Confirmed <span className="count">({confirmed.length})</span>
        </span>
      </h2>
      {confirmed.length === 0 ? (
        <p className="group-empty">None.</p>
      ) : (
        confirmed.map((item, i) => renderCard(item, i))
      )}

      <h2 className="group-header" id="group-unclear">
        <span>
          Unclear <span className="count">({unclear.length})</span>
        </span>
      </h2>
      {unclear.length === 0 ? (
        <p className="group-empty">None.</p>
      ) : (
        unclear.map((item, i) => renderCard(item, confirmed.length + i))
      )}

      <h2 className="group-header" id="group-missing">
        <span>
          Missing — To be confirmed{" "}
          <span className="count">({unresolved.length})</span>
        </span>
      </h2>
      {unresolved.length === 0 ? (
        <p className="group-empty">None.</p>
      ) : (
        unresolved.map((item, i) => renderCard(item, confirmed.length + unclear.length + i))
      )}
    </div>
  );
}
