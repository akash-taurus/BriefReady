"use client";

import { useEffect, useRef } from "react";
import { UI_COPY } from "@/lib/copy";
import { EXTRA_SAMPLES, PRIMARY_SAMPLE } from "@/lib/samples";

/** Client bounds mirrored from lib/schema.ts (kept separate so Zod stays server-only). */
export const CLIENT_MIN_INPUT_CHARS = 10;
export const CLIENT_MAX_INPUT_CHARS = 12_000;

interface InputPanelProps {
  value: string;
  onChange: (next: string) => void;
  onAnalyze: () => void;
  onRetry?: () => void;
  onCancel?: () => void;
  onClear?: () => void;
  phase: "input" | "processing";
  processingStep: 1 | 2;
  analyzing?: boolean;
  validationError: string | null;
  apiError: string | null;
  hasPreviousReview: boolean;
  onReturnToReview?: () => void;
  onUploadTxt?: (file: File) => void;
  onSampleTxt?: () => void;
  txtNotice?: string | null;
  txtError?: string | null;
}

const SAMPLE_PRESETS = [
  { id: PRIMARY_SAMPLE.id, label: "Vague 1-liner", text: PRIMARY_SAMPLE.text, description: PRIMARY_SAMPLE.description },
  { id: EXTRA_SAMPLES[0].id, label: "5-page site", text: EXTRA_SAMPLES[0].text, description: EXTRA_SAMPLES[0].description },
  { id: EXTRA_SAMPLES[1].id, label: "Messy WhatsApp", text: EXTRA_SAMPLES[1].text, description: EXTRA_SAMPLES[1].description },
  { id: EXTRA_SAMPLES[2].id, label: "Clear spec", text: EXTRA_SAMPLES[2].text, description: EXTRA_SAMPLES[2].description },
];

export function InputPanel({
  value,
  onChange,
  onAnalyze,
  onRetry,
  onCancel,
  phase,
  processingStep,
  analyzing = false,
  validationError,
  apiError,
  hasPreviousReview,
  onReturnToReview,
  onUploadTxt,
  onSampleTxt,
  txtNotice,
  txtError,
}: InputPanelProps) {
  const isProcessing = phase === "processing";
  const isBusy = isProcessing || analyzing;
  const isOverLimit = value.length > CLIENT_MAX_INPUT_CHARS;
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || isProcessing) return;
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, 170), 340);
    el.style.height = `${nextHeight}px`;
  }, [value, isProcessing]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isBusy) {
      e.preventDefault();
      onAnalyze();
    }
  };

  if (isProcessing) {
    const trimmed = value.trim().replace(/\s+/g, " ");
    const snippet = trimmed.length > 56 ? `${trimmed.slice(0, 56)}...` : trimmed;

    return (
      <div className="verify-stage">
        <section
          className="verify-card"
          aria-labelledby="processing-heading"
          aria-live="polite"
          role="status"
        >
          <p className="eyebrow-mono">AUDITING CLIENT REQUEST</p>
          <h1 className="verify-title" id="processing-heading">
            {processingStep === 1
              ? "Extracting structured requirements..."
              : "Verifying quotes against source text..."}
          </h1>

          <ol className="verify-steps">
            <li
              className={`verify-step-row ${
                processingStep === 1 ? "active" : "done"
              }`}
            >
              <span className="verify-step-left">
                <span className="verify-icon" aria-hidden="true">
                  {processingStep === 1 ? (
                    <span className="spinner-ring" />
                  ) : (
                    <span className="done-circle">
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                    </span>
                  )}
                </span>
                <span className="verify-step-label">
                  Extract structured requirements
                </span>
              </span>
              <span className="verify-step-meta">
                {processingStep === 1 ? (
                  <span className="meta-active">{UI_COPY.processingStep1}</span>
                ) : (
                  <span className="meta-done">Completed</span>
                )}
              </span>
            </li>

            <li
              className={`verify-step-row ${
                processingStep === 2 ? "active" : "waiting"
              }`}
            >
              <span className="verify-step-left">
                <span className="verify-icon" aria-hidden="true">
                  {processingStep === 2 ? (
                    <span className="spinner-ring" />
                  ) : (
                    <span className="idle-circle" />
                  )}
                </span>
                <span className="verify-step-label">
                  Verify verbatim quotes &amp; numbers in code
                </span>
              </span>
              <span className="verify-step-meta">
                {processingStep === 2 ? (
                  <span className="meta-active">Checking exact matches...</span>
                ) : (
                  <span className="meta-wait">Queued</span>
                )}
              </span>
            </li>
          </ol>

          <div className="verify-footer">
            <p className="verify-snippet" title={trimmed}>
              &ldquo;{snippet}&rdquo;
            </p>
            {onCancel && (
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={onCancel}
              >
                Cancel
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="composer-stage">
      <div className="hero-copy">
        <p className="eyebrow-mono eyebrow-pill">
          <span className="eyebrow-dot" aria-hidden="true" />
          <span>EVIDENCE-GROUNDED SCOPING AUDITOR</span>
        </p>
        <h1 className="hero-title">
          Turn messy client messages into verified briefs
        </h1>
        <p className="hero-sub">
          Every confirmed requirement is backed by an exact quote. Unstated
          details stay &ldquo;To be confirmed.&rdquo;
        </p>
      </div>

      <section
        className={`composer-card${
          validationError || apiError || txtError || isOverLimit ? " has-error" : ""
        }`}
        aria-labelledby="request-input-label"
      >
        <label
          htmlFor="client-request-input"
          className="sr-only"
          id="request-input-label"
        >
          Paste a WhatsApp message, email, or rough project notes
        </label>

        <textarea
          ref={textareaRef}
          id="client-request-input"
          className="composer-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Paste a WhatsApp message, email, or project notes"
          aria-describedby="privacy-notice input-feedback"
          aria-invalid={Boolean(validationError || apiError || isOverLimit)}
        />

        <div id="input-feedback" className="composer-alerts">
          {validationError && (
            <div className="inline-alert" role="alert">
              <span>{validationError}</span>
            </div>
          )}

          {apiError && (
            <div className="inline-alert" role="alert">
              <span>{apiError}</span>
              {onRetry && (
                <button type="button" className="btn-outline-sm" onClick={onRetry}>
                  Retry
                </button>
              )}
            </div>
          )}

          {txtError && (
            <div className="inline-alert" role="alert">
              <span>{txtError}</span>
            </div>
          )}

          {txtNotice && (
            <div className="inline-info" role="status">
              <span>{txtNotice}</span>
            </div>
          )}
        </div>

        <div className="composer-bar">
          <div className="composer-meta">
            <span
              className={`char-counter${isOverLimit ? " over" : ""}`}
              aria-live="polite"
            >
              {value.length.toLocaleString("en-US")} /{" "}
              {CLIENT_MAX_INPUT_CHARS.toLocaleString("en-US")} chars
            </span>
            <span className="meta-sep" aria-hidden="true">
              |
            </span>
            <span id="privacy-notice" className="privacy-inline">
              <svg
                className="lock-icon"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
              </svg>
              <span>Local-only · Omit sensitive data</span>
            </span>
          </div>

          <div className="composer-actions">
            {hasPreviousReview && onReturnToReview && (
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={onReturnToReview}
              >
                Back to review
              </button>
            )}
            {onUploadTxt && (
              <label className="btn-outline-sm txt-upload">
                <svg
                  className="btn-icon"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8 10.5V2.5M5 5.5l3-3 3 3" />
                  <path d="M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
                </svg>
                <span>{UI_COPY.uploadTxt}</span>
                <input
                  type="file"
                  accept=".txt,text/plain"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onUploadTxt(file);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
            <button
              type="button"
              className="btn-solid-primary"
              disabled={isBusy}
              onClick={onAnalyze}
            >
              <span>{isBusy ? "Analyzing…" : "Analyze request"}</span>
              <kbd className="kbd-hint" aria-hidden="true">
                ⌘↵
              </kbd>
            </button>
          </div>
        </div>
      </section>

      <div className="sample-row" aria-label="Sample requests">
        <span className="sample-label">Try a sample:</span>
        {SAMPLE_PRESETS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className="sample-chip"
            title={sample.description}
            onClick={() => onChange(sample.text)}
          >
            {sample.label}
          </button>
        ))}
        {onSampleTxt && (
          <button
            type="button"
            className="sample-chip"
            title="Parse a realistic WhatsApp .txt export through the chat parser"
            onClick={onSampleTxt}
          >
            Sample .txt
          </button>
        )}
      </div>
    </div>
  );
}
