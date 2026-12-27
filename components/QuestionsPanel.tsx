"use client";

import {
  UI_COPY,
  formatBriefForCopy,
  formatQuestionsForCopy,
  inferQuestionReason,
  type ChecklistItem,
} from "@/lib/copy";
import type { BriefItem } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface QuestionsPanelProps {
  originalText: string;
  items: BriefItem[];
  vagueTerms?: string[];
  checklist: ChecklistItem[];
  questions: string[];
}

function formatQuestionDisplay(question: string): string {
  // Strip raw chat export timestamp prefixes inside quoted snippets for clean UI display only.
  return question
    .replace(
      /\[\d{1,2}:\d{2}(?:\s*(?:am|pm))?,?\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\]\s*[^:]{1,40}:\s*/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function QuestionsPanel({
  originalText,
  items,
  vagueTerms = [],
  checklist,
  questions,
}: QuestionsPanelProps) {
  const questionsText = formatQuestionsForCopy(questions);
  const briefText = formatBriefForCopy({ originalText, items, checklist });

  let confirmedCount = 0;
  let unclearCount = 0;
  let missingCount = 0;
  let editedCount = 0;
  for (const item of items) {
    if (item.status === "confirmed") confirmedCount += 1;
    else if (item.status === "unclear") unclearCount += 1;
    else missingCount += 1;
    if (item.editedByUser) editedCount += 1;
  }

  return (
    <div className="questions-pane">
      <div className="copy-card">
        <div className="copy-card-head">
          <svg
            className="doc-icon"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="2" width="10" height="12" rx="1.5" />
            <path d="M5.5 5.5h5M5.5 8.5h5M5.5 11.5h3" />
          </svg>
          <div>
            <p className="copy-card-title">
              Copy-Ready Message for WhatsApp / Email
            </p>
            <p className="copy-card-sub">
              Plain text · Formatted for instant copy-paste
            </p>
          </div>
        </div>

        <div className="copy-card-body">
          {questions.length === 0 ? (
            <div className="zero-gap-box" role="status">
              <span className="zero-gap-check" aria-hidden="true">
                ✓
              </span>
              <span>{UI_COPY.noOpenQuestions}</span>
            </div>
          ) : (
            <>
              <p className="copy-salutation">
                Hi! Quick questions before we start:
              </p>
              <ol className="questions-preview-list">
                {questions.map((question, idx) => {
                  const reasonStatus = inferQuestionReason(
                    question,
                    items,
                    vagueTerms
                  );
                  const displayQuestion = formatQuestionDisplay(question);
                  return (
                    <li
                      key={`${idx}-${question.slice(0, 24)}`}
                      className="question-preview-row"
                    >
                      <span className="question-text">
                        <span className="question-num">{idx + 1}.</span>{" "}
                        {displayQuestion}
                      </span>
                      <StatusBadge status={reasonStatus} />
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>

        <div className="copy-card-summary">
          <span>
            BRIEF READY TO COPY · {confirmedCount} Confirmed · {unclearCount}{" "}
            Unclear · {missingCount} Missing
            {editedCount > 0 ? ` · ${editedCount} Edited` : ""}
          </span>
        </div>
      </div>

      <details className="copy-preview-details">
        <summary className="copy-preview-summary">
          Preview raw plain-text exports
        </summary>
        <div className="copy-preview-grid">
          <div>
            <label htmlFor="preview-questions" className="copy-preview-label">
              WhatsApp / Email questions
            </label>
            <textarea
              id="preview-questions"
              className="copy-preview-area"
              readOnly
              value={questionsText}
            />
          </div>
          <div>
            <label htmlFor="preview-brief" className="copy-preview-label">
              Copy Brief
            </label>
            <textarea
              id="preview-brief"
              className="copy-preview-area"
              readOnly
              value={briefText}
            />
          </div>
        </div>
      </details>
    </div>
  );
}
