"use client";

import { useState } from "react";
import type { ChecklistItem } from "@/lib/copy";
import type { BriefItem } from "@/lib/types";
import { EditedTag, StatusBadge } from "./StatusBadge";

interface BriefEditorProps {
  items: BriefItem[];
  checklist: ChecklistItem[];
  onUpdateItemValue: (id: string, nextValue: string) => void;
  onAddItem: (field: string, value: string) => void;
  onToggleChecklist: (id: string) => void;
  onUpdateChecklistLabel: (id: string, nextLabel: string) => void;
  onAddChecklist: (label: string) => void;
  onRemoveChecklist: (id: string) => void;
}

export function BriefEditor({
  items,
  checklist,
  onUpdateItemValue,
  onAddItem,
  onToggleChecklist,
  onUpdateChecklistLabel,
  onAddChecklist,
  onRemoveChecklist,
}: BriefEditorProps) {
  const [newChecklistLabel, setNewChecklistLabel] = useState("");
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldValue, setNewFieldValue] = useState("");

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newChecklistLabel.trim();
    if (!trimmed) return;
    onAddChecklist(trimmed);
    setNewChecklistLabel("");
  };

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    const field = newFieldName.trim();
    const val = newFieldValue.trim();
    if (!field || !val) return;
    onAddItem(field, val);
    setNewFieldName("");
    setNewFieldValue("");
  };

  return (
    <div className="deliverables-pane">
      <div className="checklist-section">
        <div className="section-head-row">
          <h2 className="audit-group-label section-group-heading">
            <span className="group-dot confirmed" aria-hidden="true" />
            <span>Deliverables Checklist</span>
            <span className="group-count">{checklist.length}</span>
            <span className="group-line" aria-hidden="true" />
          </h2>
          <span className="muted-mono">Check off or add items</span>
        </div>

        {checklist.length === 0 ? (
          <p className="group-empty">No deliverables yet — add one below</p>
        ) : (
          <div className="checklist-items">
            {checklist.map((entry) => (
              <div key={entry.id} className="checklist-row">
                <input
                  type="checkbox"
                  id={`chk-box-${entry.id}`}
                  checked={entry.checked}
                  onChange={() => onToggleChecklist(entry.id)}
                  aria-label={`Mark ${entry.label} complete`}
                />
                <input
                  type="text"
                  className={`checklist-input${entry.checked ? " done" : ""}`}
                  value={entry.label}
                  onChange={(e) =>
                    onUpdateChecklistLabel(entry.id, e.target.value)
                  }
                  aria-label={`Edit deliverable ${entry.label}`}
                />
                {entry.editedByUser && <EditedTag />}
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => onRemoveChecklist(entry.id)}
                  aria-label={`Remove ${entry.label}`}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          className="add-row"
          onSubmit={handleAddChecklist}
          aria-label="Add deliverable item"
        >
          <label htmlFor="new-deliverable-input" className="sr-only">
            New deliverable item
          </label>
          <input
            id="new-deliverable-input"
            type="text"
            className="dark-input"
            placeholder="Add deliverable (e.g. Contact form setup)"
            value={newChecklistLabel}
            onChange={(e) => setNewChecklistLabel(e.target.value)}
          />
          <button type="submit" className="btn-outline-sm">
            + Add item
          </button>
        </form>
      </div>

      <div className="editor-section">
        <div className="section-head-row">
          <h2 className="audit-group-label section-group-heading">
            <span className="group-dot missing" aria-hidden="true" />
            <span>Editable Brief Summary</span>
            <span className="group-count">{items.length}</span>
            <span className="group-line" aria-hidden="true" />
          </h2>
          <span className="muted-mono">Edits tagged &ldquo;Edited by user&rdquo;</span>
        </div>

        <div className="editor-list">
          {items.map((item) => {
            const inputId = `edit-item-${item.id}`;
            return (
              <div key={item.id} className="editor-card">
                <div className="editor-card-head">
                  <label htmlFor={inputId} className="editor-label">
                    {item.field}
                  </label>
                  <div className="audit-badges">
                    {item.editedByUser && <EditedTag />}
                    <StatusBadge status={item.status} />
                  </div>
                </div>

                <input
                  id={inputId}
                  type="text"
                  className="dark-input"
                  value={item.value}
                  onChange={(e) => onUpdateItemValue(item.id, e.target.value)}
                />

                {item.sourceQuote && (
                  <blockquote
                    className={`quote-block${
                      item.status === "unclear" ? " unclear" : " confirmed"
                    }`}
                  >
                    <span>Original quote: &ldquo;{item.sourceQuote}&rdquo;</span>
                  </blockquote>
                )}
              </div>
            );
          })}
        </div>

        <form
          className="add-row add-row-2col"
          onSubmit={handleAddField}
          aria-label="Add brief field"
        >
          <label htmlFor="new-field-name" className="sr-only">
            New field name
          </label>
          <input
            id="new-field-name"
            type="text"
            className="dark-input"
            placeholder="Add field (e.g. Hosting)"
            value={newFieldName}
            onChange={(e) => setNewFieldName(e.target.value)}
          />
          <label htmlFor="new-field-value" className="sr-only">
            New field value
          </label>
          <input
            id="new-field-value"
            type="text"
            className="dark-input"
            placeholder="Agreed value"
            value={newFieldValue}
            onChange={(e) => setNewFieldValue(e.target.value)}
          />
          <button type="submit" className="btn-outline-sm">
            + Add field
          </button>
        </form>
      </div>
    </div>
  );
}
