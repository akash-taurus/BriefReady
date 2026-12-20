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
    <div>
      <p className="duplicate-hint" style={{ margin: "4px 0 12px" }}>
        Any edit marks the field <strong>Edited by user</strong> while keeping the original client quote distinct for review.
      </p>

      <div className="editor-list">
        {items.map((item) => {
          const inputId = `edit-item-${item.id}`;
          return (
            <div key={item.id} className="editor-card">
              <div className="editor-card-head">
                <div className="audit-field-row">
                  <label htmlFor={inputId} className="editor-label">
                    {item.field}
                  </label>
                  {item.editedByUser && <EditedTag />}
                </div>
                <StatusBadge status={item.status} />
              </div>

              <input
                id={inputId}
                type="text"
                className="editor-input"
                value={item.value}
                onChange={(e) => onUpdateItemValue(item.id, e.target.value)}
              />

              {item.sourceQuote && (
                <p
                  className={`quote-exhibit${
                    item.status === "unclear" ? " vague" : ""
                  }`}
                >
                  <span className="who">Original quote in request</span>“
                  {item.sourceQuote}”
                </p>
              )}
            </div>
          );
        })}
      </div>

      <form className="add-row" onSubmit={handleAddField} aria-label="Add brief field">
        <label htmlFor="new-field-name" className="sr-only">
          New field name
        </label>
        <input
          id="new-field-name"
          type="text"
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
          placeholder="Agreed value"
          value={newFieldValue}
          onChange={(e) => setNewFieldValue(e.target.value)}
        />
        <button type="submit" className="btn sm">
          Add field
        </button>
      </form>

      <div className="checklist-section">
        <h3 className="group-header" style={{ marginTop: 0 }}>
          <span>
            Deliverables checklist{" "}
            <span className="count">({checklist.length})</span>
          </span>
        </h3>

        {checklist.length === 0 ? (
          <p className="group-empty">No deliverables yet — add one below.</p>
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
                  value={entry.label}
                  onChange={(e) =>
                    onUpdateChecklistLabel(entry.id, e.target.value)
                  }
                  aria-label={`Edit deliverable ${entry.label}`}
                />
                {entry.editedByUser && <EditedTag />}
                <button
                  type="button"
                  className="btn ghost sm"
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
          aria-label="Add deliverable checklist item"
        >
          <label htmlFor="new-checklist-item" className="sr-only">
            New deliverable item
          </label>
          <input
            id="new-checklist-item"
            type="text"
            placeholder="Add a deliverable (e.g. Deploy to custom domain)"
            value={newChecklistLabel}
            onChange={(e) => setNewChecklistLabel(e.target.value)}
          />
          <button type="submit" className="btn sm">
            Add item
          </button>
        </form>
      </div>
    </div>
  );
}
