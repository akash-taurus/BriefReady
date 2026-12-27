"use client";

import { useState, type RefObject } from "react";
import type { BriefItem } from "@/lib/types";
import { EditedTag, StatusBadge } from "./StatusBadge";

interface AuditListProps {
  items: BriefItem[];
  activeId: string | null;
  peekId: string | null;
  pulseId: string | null;
  linkedPulseId?: string | null;
  quoteMatchCounts: Record<string, number>;
  cardRefs: RefObject<Record<string, HTMLElement | null>>;
  onSelectItem: (item: BriefItem) => void;
  onPeekItem: (id: string | null) => void;
  onUpdateItemValue: (id: string, nextValue: string) => void;
}

export function AuditList({
  items,
  activeId,
  peekId,
  pulseId,
  linkedPulseId,
  quoteMatchCounts,
  cardRefs,
  onSelectItem,
  onPeekItem,
  onUpdateItemValue,
}: AuditListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState("");

  const confirmed = items.filter((item) => item.status === "confirmed");
  const unclear = items.filter((item) => item.status === "unclear");
  const unresolved = items.filter(
    (item) => item.status === "missing" || item.status === "unverified"
  );

  const startInlineEdit = (item: BriefItem) => {
    setEditingId(item.id);
    setDraftValue(item.value);
  };

  const commitInlineEdit = (item: BriefItem) => {
    const trimmed = draftValue.trim();
    if (trimmed && trimmed !== item.value) {
      onUpdateItemValue(item.id, trimmed);
    }
    setEditingId(null);
  };

  const renderCard = (item: BriefItem, staggerIndex = 0) => {
    const isActive = activeId === item.id;
    const isPeek = peekId === item.id && !isActive;
    const isPulse = pulseId === item.id;
    const isLinkedPulse = linkedPulseId === item.id;
    const isUnresolved =
      item.status === "missing" || item.status === "unverified";
    const matchCount = quoteMatchCounts[item.id] ?? 0;
    const isEditing = editingId === item.id;

    return (
      <article
        key={item.id}
        ref={(el) => {
          cardRefs.current[item.id] = el;
        }}
        data-item-id={item.id}
        tabIndex={0}
        style={{ animationDelay: `${Math.min(staggerIndex, 6) * 40}ms` }}
        className={`audit-card status-${
          item.status === "confirmed"
            ? "confirmed"
            : item.status === "unclear"
            ? "unclear"
            : "missing"
        }${isActive ? " active" : ""}${isPeek ? " peek" : ""}${
          isPulse ? " pulse" : ""
        }${isLinkedPulse ? " link-pulse" : ""}`}
        onClick={() => {
          if (!isEditing) onSelectItem(item);
        }}
        onKeyDown={(e) => {
          if (isEditing) return;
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
          <div className="audit-badges">
            <StatusBadge status={item.status} />
            {item.editedByUser && <EditedTag />}
          </div>
          {!isEditing && (
            <button
              type="button"
              className="card-edit-btn"
              onClick={(e) => {
                e.stopPropagation();
                startInlineEdit(item);
              }}
              aria-label={`Edit ${item.field}`}
            >
              Edit
            </button>
          )}
        </div>

        <h3 className="audit-field">{item.field}</h3>

        {isEditing ? (
          <form
            className="inline-edit-form"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              commitInlineEdit(item);
            }}
          >
            <label htmlFor={`audit-edit-${item.id}`} className="sr-only">
              Edit {item.field}
            </label>
            <input
              id={`audit-edit-${item.id}`}
              type="text"
              className="inline-edit-input"
              value={draftValue}
              autoFocus
              onChange={(e) => setDraftValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setEditingId(null);
                }
              }}
            />
            <div className="inline-edit-actions">
              <button type="submit" className="btn-solid-sm">
                Save
              </button>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setEditingId(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <p className={`audit-value${isUnresolved && !item.editedByUser ? " unresolved" : ""}`}>
            {item.value}
          </p>
        )}

        {!isUnresolved && item.sourceQuote && matchCount > 0 && (
          <blockquote
            className={`quote-block${
              item.status === "unclear" ? " unclear" : " confirmed"
            }`}
          >
            <span>&ldquo;{item.sourceQuote}&rdquo;</span>
          </blockquote>
        )}

        {!isUnresolved && item.sourceQuote && matchCount === 0 && (
          <blockquote className="quote-block notfound">
            <span>Quote not found in request: &ldquo;{item.sourceQuote}&rdquo;</span>
          </blockquote>
        )}

        {(isUnresolved || matchCount > 1) && (
          <p className="audit-card-hint">
            {isUnresolved
              ? "No verbatim quote — ask client to confirm"
              : `Appears ${matchCount}× — clicks jump to first match`}
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="audit-groups">
      <section aria-labelledby="group-confirmed" className="audit-section">
        <h2 className="audit-group-label" id="group-confirmed">
          <span className="group-dot confirmed" aria-hidden="true" />
          <span>Confirmed</span>
          <span className="group-count">{confirmed.length}</span>
          <span className="group-line" aria-hidden="true" />
        </h2>
        {confirmed.length === 0 ? (
          <p className="group-empty">No confirmed items extracted</p>
        ) : (
          <div className="audit-grid">
            {confirmed.map((item, i) => renderCard(item, i))}
          </div>
        )}
      </section>

      <section aria-labelledby="group-unclear" className="audit-section">
        <h2 className="audit-group-label" id="group-unclear">
          <span className="group-dot unclear" aria-hidden="true" />
          <span>Unclear</span>
          <span className="group-count">{unclear.length}</span>
          <span className="group-line" aria-hidden="true" />
        </h2>
        {unclear.length === 0 ? (
          <p className="group-empty">No unclear wording flagged</p>
        ) : (
          <div className="audit-grid">
            {unclear.map((item, i) => renderCard(item, confirmed.length + i))}
          </div>
        )}
      </section>

      <section aria-labelledby="group-missing" className="audit-section">
        <h2 className="audit-group-label" id="group-missing">
          <span className="group-dot missing" aria-hidden="true" />
          <span>Missing — To Be Confirmed</span>
          <span className="group-count">{unresolved.length}</span>
          <span className="group-line" aria-hidden="true" />
        </h2>
        {unresolved.length === 0 ? (
          <p className="group-empty">No missing items</p>
        ) : (
          <div className="audit-grid">
            {unresolved.map((item, i) =>
              renderCard(item, confirmed.length + unclear.length + i)
            )}
          </div>
        )}
      </section>
    </div>
  );
}
