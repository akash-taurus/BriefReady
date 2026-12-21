"use client";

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
  onClear?: () => void;
  phase: "input" | "processing";
  processingStep: 1 | 2;
  validationError: string | null;
  apiError: string | null;
  hasPreviousReview: boolean;
  onReturnToReview?: () => void;
}

export function InputPanel({
  value,
  onChange,
  onAnalyze,
  onRetry,
  onClear,
  phase,
  processingStep,
  validationError,
  apiError,
  hasPreviousReview,
  onReturnToReview,
}: InputPanelProps) {
  const isProcessing = phase === "processing";
  const isOverLimit = value.length > CLIENT_MAX_INPUT_CHARS;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isProcessing) {
      e.preventDefault();
      onAnalyze();
    }
  };

  if (isProcessing) {
    return (
      <>
      <section
        className="panel processing-panel"
        aria-labelledby="processing-heading"
        aria-live="polite"
        role="status"
      >
        <p className="section-label">Checking scope</p>
        <h2 className="processing-title" id="processing-heading">
          {processingStep === 1 ? UI_COPY.processingStep1 : UI_COPY.processingStep2}
        </h2>
        <p className="processing-sub">
          Nothing is shown until every extracted quote is verified against your original message.
        </p>
        <ol className="step-list">
          <li
            className={`step-item ${
              processingStep === 1 ? "active" : "done"
            }`}
          >
            <span className="step-marker" aria-hidden="true">
              {processingStep === 1 ? <span className="step-dot" /> : "✓"}
            </span>
            <span>{UI_COPY.processingStep1}</span>
          </li>
          <li className={`step-item ${processingStep === 2 ? "active" : ""}`}>
            <span className="step-marker" aria-hidden="true">
              {processingStep === 2 ? <span className="step-dot" /> : "2"}
            </span>
            <span>{UI_COPY.processingStep2}</span>
          </li>
        </ol>
      </section>
      <div className="skeleton-stack" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton-card">
            <span className="skeleton-bar w40" />
            <span className="skeleton-bar w70" />
            <span className="skeleton-bar w55" />
          </div>
        ))}
      </div>
      </>
    );
  }

  return (
    <section className="panel input-stage" aria-labelledby="request-input-label">
      <div className="input-header">
        <label htmlFor="client-request-input" className="input-label" id="request-input-label">
          Paste the client&apos;s raw request
        </label>
        <span
          className={`char-counter ${isOverLimit ? "over" : ""}`}
          aria-live="polite"
        >
          {value.length.toLocaleString("en-US")} /{" "}
          {CLIENT_MAX_INPUT_CHARS.toLocaleString("en-US")} chars
        </span>
      </div>

      <textarea
        id="client-request-input"
        className="request-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Paste a WhatsApp message, email, or rough project notes here..."
        aria-describedby="privacy-notice input-feedback"
        aria-invalid={Boolean(validationError || apiError || isOverLimit)}
      />

      <p id="privacy-notice" className="privacy-note">
        Avoid pasting passwords, card numbers, or private keys. Drafts stay in your browser only — no account required.
      </p>

      <div id="input-feedback">
        {validationError && (
          <div className="inline-alert" role="alert">
            <span>{validationError}</span>
          </div>
        )}

        {apiError && (
          <div className="inline-alert" role="alert">
            <span>{apiError}</span>
            {onRetry && (
              <button type="button" className="btn sm" onClick={onRetry}>
                Retry
              </button>
            )}
          </div>
        )}
      </div>

      <div className="input-actions">
        <div className="input-actions-left">
          <button
            type="button"
            className="btn"
            onClick={() => onChange(PRIMARY_SAMPLE.text)}
          >
            {PRIMARY_SAMPLE.label}
          </button>
          {value.length > 0 && onClear && (
            <button type="button" className="btn ghost" onClick={onClear}>
              Clear
            </button>
          )}
          {hasPreviousReview && onReturnToReview && (
            <button type="button" className="btn ghost" onClick={onReturnToReview}>
              Back to review
            </button>
          )}
        </div>

        <div className="input-actions-right">
          <button type="button" className="btn primary" onClick={onAnalyze}>
            Analyze request
          </button>
        </div>
      </div>

      <div className="preset-row" aria-label="More sample requests">
        <span className="preset-label">Try also:</span>
        {EXTRA_SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className="chip-btn"
            title={sample.description}
            onClick={() => onChange(sample.text)}
          >
            {sample.label}
          </button>
        ))}
      </div>
    </section>
  );
}
