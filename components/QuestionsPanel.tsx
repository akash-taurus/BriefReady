"use client";

import { useEffect, useRef, useState } from "react";
import {
  UI_COPY,
  formatBriefForCopy,
  formatQuestionsForCopy,
  type ChecklistItem,
} from "@/lib/copy";
import type { BriefItem } from "@/lib/types";

interface QuestionsPanelProps {
  originalText: string;
  items: BriefItem[];
  checklist: ChecklistItem[];
  questions: string[];
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function QuestionsPanel({
  originalText,
  items,
  checklist,
  questions,
}: QuestionsPanelProps) {
  const [copiedTarget, setCopiedTarget] = useState<"questions" | "brief" | null>(
    null
  );
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const questionsText = formatQuestionsForCopy(questions);
  const briefText = formatBriefForCopy({ originalText, items, checklist });

  const handleCopy = async (target: "questions" | "brief") => {
    const text = target === "questions" ? questionsText : briefText;
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedTarget(target);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
    }, 1800);
  };

  return (
    <section
      className="panel questions-panel"
      aria-labelledby="questions-heading"
    >
      <div className="questions-header">
        <div>
          <p className="section-label">Client follow-up &amp; export</p>
          <h2
            id="questions-heading"
            style={{ margin: "4px 0 0", fontSize: "17px", fontWeight: 700 }}
          >
            Open questions ({questions.length})
          </h2>
          <p className="questions-sub">
            Plain text, numbered for WhatsApp or email — no markdown tables.
          </p>
        </div>

        <div className="copy-actions">
          <button
            type="button"
            className={`btn primary${copiedTarget === "questions" ? " copied" : ""}`}
            onClick={() => handleCopy("questions")}
          >
            {copiedTarget === "questions"
              ? UI_COPY.copied
              : "Copy for WhatsApp/Email"}
          </button>
          <button
            type="button"
            className={`btn${copiedTarget === "brief" ? " copied" : ""}`}
            onClick={() => handleCopy("brief")}
          >
            {copiedTarget === "brief" ? UI_COPY.copied : "Copy Brief"}
          </button>
          <span className="copy-feedback" role="status" aria-live="polite">
            {copiedTarget ? UI_COPY.copied : ""}
          </span>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="zero-gap-box" role="status">
          <span aria-hidden="true">✓</span>
          <span>{UI_COPY.noOpenQuestions}</span>
        </div>
      ) : (
        <ol className="questions-list">
          {questions.map((question, idx) => (
            <li key={`${idx}-${question.slice(0, 24)}`}>{question}</li>
          ))}
        </ol>
      )}

      <details className="copy-preview-details">
        <summary className="copy-preview-summary">
          Preview exact copied plain text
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
    </section>
  );
}
