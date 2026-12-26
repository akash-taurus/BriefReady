"use client";

import { UI_COPY, formatDiffSummary } from "@/lib/copy";
import type { ConflictChoice, ReplyDiff } from "@/lib/types";

interface ReplyDiffPanelProps {
  replyText: string;
  onReplyTextChange: (next: string) => void;
  onAnalyzeReply: () => void;
  replyError: string | null;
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
  analyzing,
  confirmedJob,
  diff,
  onConflictChoice,
}: ReplyDiffPanelProps) {
  return (
    <section className="reply-panel" aria-labelledby="reply-panel-heading">
      <h2 className="pane-eyebrow" id="reply-panel-heading">
        {confirmedJob ? UI_COPY.addScopeMessage : UI_COPY.replyPanelTitle}
      </h2>
      <p className="reply-hint">{UI_COPY.replyPanelHint}</p>
      <textarea
        className="reply-textarea"
        value={replyText}
        onChange={(event) => onReplyTextChange(event.target.value)}
        placeholder="Paste the client's WhatsApp or email reply"
        aria-invalid={Boolean(replyError)}
      />
      {replyError && (
        <div className="inline-alert" role="alert">
          {replyError}
        </div>
      )}
      <button
        type="button"
        className="btn-solid-primary"
        onClick={onAnalyzeReply}
        disabled={analyzing}
      >
        {analyzing ? "Re-analyzing…" : UI_COPY.reanalyzeReply}
      </button>

      {diff && (
        <div className="diff-summary" aria-live="polite">
          <p className="diff-counts">{formatDiffSummary(diff)}</p>
          <ul className="diff-rows">
            {diff.rows.map((row, index) => (
              <li key={`${row.itemId}-${row.kind}-${index}`} className={`diff-row diff-${row.kind}`}>
                <strong>{row.field}</strong>
                <span>
                  {row.beforeValue} → {row.afterValue}
                </span>
                {row.replyQuote && <em>“{row.replyQuote}”</em>}
                {row.kind === "conflict" && (
                  <div className="conflict-box">
                    <p>{row.conflictNote}</p>
                    <div className="conflict-actions">
                      <button
                        type="button"
                        className="btn-outline-sm"
                        onClick={() => onConflictChoice(row.itemId, "keep_current")}
                      >
                        {UI_COPY.keepCurrent}
                      </button>
                      <button
                        type="button"
                        className="btn-solid-md"
                        onClick={() => onConflictChoice(row.itemId, "accept_reply")}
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
