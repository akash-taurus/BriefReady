"use client";

import { UI_COPY, formatDiffSummary } from "@/lib/copy";
import { SAMPLE_SCOPE_ADDITION_REPLY } from "@/lib/samples";
import type { ConflictChoice, ReplyDiff } from "@/lib/types";

const T10_REPLY_SAMPLE = `Hey, answering your questions:
1. We need 4 pages: Home, Menu, About, Contact.
2. Launch deadline is 20 July 2026.
3. I will send all copy and photos by 5 July 2026.`;

const CONFLICT_REPLY_SAMPLE = `Update on scope:
1. Launch deadline is 15 September 2026.
2. We need 8 pages total and our budget is ₹40,000.`;

interface ReplyDiffPanelProps {
  replyText: string;
  onReplyTextChange: (next: string) => void;
  onAnalyzeReply: () => void;
  replyError: string | null;
  replyNotice?: string | null;
  analyzing: boolean;
  confirmedJob: boolean;
  diff: ReplyDiff | null;
  onConflictChoice: (itemId: string, choice: ConflictChoice) => void;
}

export function ReplyDiffPanel({
  replyText,
  onReplyTextChange,
  onAnalyzeReply,
  replyError,
  replyNotice,
  analyzing,
  confirmedJob,
  diff,
  onConflictChoice,
}: ReplyDiffPanelProps) {
  return (
    <section className="reply-panel" aria-labelledby="reply-panel-heading">
      <div className="reply-panel-head">
        <h2 className="reply-title" id="reply-panel-heading">
          {confirmedJob ? UI_COPY.addScopeMessage : "Client Reply Re-Analysis"}
        </h2>
        <p className="reply-hint">{UI_COPY.replyPanelHint}</p>
      </div>

      {confirmedJob && (
        <p className="inline-info reply-confirmed-note" role="note">
          Job confirmed — paste any new client message to diff mid-project scope
          additions without overwriting your edits.
        </p>
      )}

      <div
        className={`reply-composer-card${replyError ? " has-error" : ""}`}
      >
        <label htmlFor="client-reply-input" className="sr-only">
          Paste the client reply
        </label>
        <textarea
          id="client-reply-input"
          className="reply-textarea"
          value={replyText}
          onChange={(event) => onReplyTextChange(event.target.value)}
          placeholder="Paste the client's WhatsApp or email reply..."
          aria-invalid={Boolean(replyError)}
        />

        {(replyError || replyNotice) && (
          <div className="reply-alerts">
            {replyError && (
              <div className="inline-alert" role="alert">
                {replyError}
              </div>
            )}
            {replyNotice && (
              <div className="inline-info" role="status">
                {replyNotice}
              </div>
            )}
          </div>
        )}

        <div className="reply-composer-bar">
          <div className="reply-sample-chips">
            <span className="sample-label">Try:</span>
            <button
              type="button"
              className="sample-chip"
              onClick={() => onReplyTextChange(T10_REPLY_SAMPLE)}
            >
              Try T10 reply
            </button>
            <button
              type="button"
              className="sample-chip"
              onClick={() => onReplyTextChange(CONFLICT_REPLY_SAMPLE)}
            >
              Try conflicting reply
            </button>
            <button
              type="button"
              className="sample-chip"
              onClick={() => onReplyTextChange(SAMPLE_SCOPE_ADDITION_REPLY)}
            >
              Try scope addition
            </button>
          </div>

          <button
            type="button"
            className="btn-solid-primary"
            onClick={onAnalyzeReply}
            disabled={analyzing}
          >
            {analyzing ? "Re-analyzing…" : UI_COPY.reanalyzeReply}
          </button>
        </div>
      </div>

      {diff && (
        <div className="diff-summary" aria-live="polite">
          <p className="diff-counts">{formatDiffSummary(diff)}</p>
          <ul className="diff-rows">
            {diff.rows.map((row, index) => (
              <li
                key={`${row.itemId}-${row.kind}-${index}`}
                className={`diff-row diff-${row.kind}`}
              >
                <div className="diff-row-head">
                  <strong className="diff-row-field">{row.field}</strong>
                  <span className={`diff-kind-pill diff-kind-${row.kind}`}>
                    {row.kind.replace("_", " ")}
                  </span>
                </div>
                <span className="diff-row-values">
                  {row.beforeValue} → {row.afterValue}
                </span>
                {row.replyQuote && (
                  <blockquote className="quote-block confirmed">
                    <span>&ldquo;{row.replyQuote}&rdquo;</span>
                  </blockquote>
                )}
                {row.kind === "conflict" && (
                  <div className="conflict-box">
                    <p className="conflict-note">{row.conflictNote}</p>
                    <div className="conflict-actions">
                      <button
                        type="button"
                        className="btn-outline-sm"
                        onClick={() =>
                          onConflictChoice(row.itemId, "keep_current")
                        }
                      >
                        {UI_COPY.keepCurrent}
                      </button>
                      <button
                        type="button"
                        className="btn-solid-md"
                        onClick={() =>
                          onConflictChoice(row.itemId, "accept_reply")
                        }
                      >
                        {UI_COPY.acceptReply}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
