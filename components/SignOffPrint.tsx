"use client";

import { useEffect, useState } from "react";
import { UI_COPY, type ChecklistItem } from "@/lib/copy";
import {
  JOB_STATUS_LABELS,
  UNRESOLVED_VALUE,
  type BriefItem,
  type JobStatus,
  type OutOfScopeItem,
} from "@/lib/types";

interface SignOffPrintProps {
  title: string;
  status: JobStatus;
  originalText: string;
  replyTexts: string[];
  items: BriefItem[];
  checklist: ChecklistItem[];
  outOfScope: OutOfScopeItem[];
}

export function SignOffPrint({
  title,
  status,
  originalText,
  replyTexts,
  items,
  checklist,
  outOfScope,
}: SignOffPrintProps) {
  const [printedDate, setPrintedDate] = useState("");

  useEffect(() => {
    setPrintedDate(
      new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    );
  }, []);

  const confirmed = items.filter((item) => item.status === "confirmed");
  const unclear = items.filter((item) => item.status === "unclear");
  const unresolved = items.filter(
    (item) => item.status === "missing" || item.status === "unverified"
  );

  return (
    <article className="signoff-print" aria-hidden="true">
      <header className="print-header">
        <div className="print-brand-col">
          <div className="print-brand-eyebrow">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8L14 2.5Z" />
              <path d="M14 2.5V8h5.5" />
              <path d="m9 14.5 2 2 4.25-4.5" />
            </svg>
            <span>BriefReady — Verified Scope Brief</span>
          </div>
          <h1 className="print-title">{title.trim() || "Project brief"}</h1>
          <p className="print-subtitle">
            Quote-backed requirements only. Unstated details remain &ldquo;
            {UNRESOLVED_VALUE}.&rdquo;
          </p>
        </div>

        <div className="print-meta-col">
          <span className="print-status-pill">
            Status: {JOB_STATUS_LABELS[status]}
          </span>
          {printedDate && (
            <span className="print-date">Printed: {printedDate}</span>
          )}
        </div>
      </header>

      <section className="print-section">
        <h2 className="print-section-title">Confirmed ({confirmed.length})</h2>
        {confirmed.length === 0 ? (
          <p className="print-empty">No confirmed items yet.</p>
        ) : (
          <div className="print-cards-grid">
            {confirmed.map((item) => (
              <div key={item.id} className="print-item-card">
                <div className="print-card-head">
                  <strong className="print-field">{item.field}</strong>
                  <div className="print-tags">
                    <span className="print-tag print-tag-confirmed">
                      ✓ Confirmed
                    </span>
                    {item.editedByUser && (
                      <span className="print-tag print-tag-edited">
                        ✎ {UI_COPY.editedTag}
                      </span>
                    )}
                  </div>
                </div>
                <p className="print-value">{item.value}</p>
                {item.sourceQuote && (
                  <blockquote className="print-quote">
                    &ldquo;{item.sourceQuote}&rdquo;
                  </blockquote>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="print-section">
        <h2 className="print-section-title">Unclear ({unclear.length})</h2>
        {unclear.length === 0 ? (
          <p className="print-empty">No unclear wording flagged.</p>
        ) : (
          <div className="print-cards-grid">
            {unclear.map((item) => (
              <div key={item.id} className="print-item-card">
                <div className="print-card-head">
                  <strong className="print-field">{item.field}</strong>
                  <div className="print-tags">
                    <span className="print-tag print-tag-unclear">
                      ⚠ Unclear
                    </span>
                    {item.editedByUser && (
                      <span className="print-tag print-tag-edited">
                        ✎ {UI_COPY.editedTag}
                      </span>
                    )}
                  </div>
                </div>
                <p className="print-value">{item.value}</p>
                {item.sourceQuote && (
                  <blockquote className="print-quote">
                    &ldquo;{item.sourceQuote}&rdquo;
                  </blockquote>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="print-section">
        <h2 className="print-section-title">
          To be confirmed ({unresolved.length})
        </h2>
        {unresolved.length === 0 ? (
          <p className="print-empty">No missing items.</p>
        ) : (
          <div className="print-cards-grid">
            {unresolved.map((item) => (
              <div key={item.id} className="print-item-card">
                <div className="print-card-head">
                  <strong className="print-field">{item.field}</strong>
                  <div className="print-tags">
                    <span className="print-tag print-tag-missing">
                      ? {item.status === "unverified" ? "Unverified" : "Missing"}
                    </span>
                    {item.editedByUser && (
                      <span className="print-tag print-tag-edited">
                        ✎ {UI_COPY.editedTag}
                      </span>
                    )}
                  </div>
                </div>
                <p className="print-value">{item.value}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="print-section">
        <h2 className="print-section-title">
          Deliverables checklist ({checklist.length})
        </h2>
        {checklist.length === 0 ? (
          <div className="print-checklist-row">
            <span className="print-checkbox">☐</span>
            <span>Confirm final deliverables with client</span>
          </div>
        ) : (
          <ul className="print-checklist">
            {checklist.map((entry) => (
              <li key={entry.id} className="print-checklist-row">
                <span className="print-checkbox">
                  {entry.checked ? "☑" : "☐"}
                </span>
                <span className="print-checklist-label">{entry.label}</span>
                {entry.editedByUser && (
                  <span className="print-tag print-tag-edited">
                    ✎ {UI_COPY.editedTag}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="print-section">
        <h2 className="print-section-title">
          Out of scope ({outOfScope.length})
        </h2>
        {outOfScope.length === 0 ? (
          <p className="print-empty">None stated in this request.</p>
        ) : (
          <div className="print-cards-grid">
            {outOfScope.map((item) => (
              <div key={item.id} className="print-item-card">
                <div className="print-card-head">
                  <strong className="print-field">{item.value}</strong>
                  <div className="print-tags">
                    <span className="print-tag">
                      {item.status === "confirmed"
                        ? "✓ Confirmed"
                        : item.status === "unclear"
                        ? "⚠ Unclear"
                        : "? Unverified"}
                    </span>
                    {item.editedByUser && (
                      <span className="print-tag print-tag-edited">
                        ✎ {UI_COPY.editedTag}
                      </span>
                    )}
                  </div>
                </div>
                {item.sourceQuote && (
                  <blockquote className="print-quote">
                    &ldquo;{item.sourceQuote}&rdquo;
                  </blockquote>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="print-section">
        <h2 className="print-section-title">Source Request Reference</h2>
        <div className="print-source-box">
          <p className="print-source-label">Original request</p>
          <p className="print-source-text">
            {originalText.trim() || "No original request saved."}
          </p>
          {replyTexts.map((reply, idx) => (
            <div key={idx} className="print-reply-ref">
              <p className="print-source-label">Client reply {idx + 1}</p>
              <p className="print-source-text">{reply.trim()}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="print-signoff-box">
        <h2 className="print-section-title">Client Sign-Off</h2>
        <p className="print-signoff-note">
          Quotes prove verbatim words. Please review scope, exclusions, and any
          items marked &ldquo;{UI_COPY.editedTag}&rdquo; before signing off.
        </p>
        <div className="print-signoff-lines">
          <span>Client Name: ______________________________</span>
          <span>Date: ______________</span>
        </div>
      </section>
    </article>
  );
}
