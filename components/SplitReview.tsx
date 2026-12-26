"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { UI_COPY, type ChecklistItem } from "@/lib/copy";
import { buildHighlightSegments } from "@/lib/highlight";
import type { BriefItem } from "@/lib/types";
import { AuditList } from "./AuditList";
import { BriefEditor } from "./BriefEditor";
import { QuestionsPanel } from "./QuestionsPanel";

export type ReviewTab = "audit" | "deliverables" | "questions";

interface SplitReviewProps {
  originalText: string;
  replyTexts?: string[];
  items: BriefItem[];
  vagueTerms: string[];
  checklist: ChecklistItem[];
  questions: string[];
  rightTab: ReviewTab;
  onRightTabChange: (tab: ReviewTab) => void;
  onEditRequest: () => void;
  onUpdateItemValue: (id: string, nextValue: string) => void;
  onAddItem: (field: string, value: string) => void;
  onToggleChecklist: (id: string) => void;
  onUpdateChecklistLabel: (id: string, nextLabel: string) => void;
  onAddChecklist: (label: string) => void;
  onRemoveChecklist: (id: string) => void;
}

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 860px)").matches;
}

function preferredScrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

export function SplitReview({
  originalText,
  replyTexts = [],
  items,
  vagueTerms,
  checklist,
  questions,
  rightTab,
  onRightTabChange,
  onEditRequest,
  onUpdateItemValue,
  onAddItem,
  onToggleChecklist,
  onUpdateChecklistLabel,
  onAddChecklist,
  onRemoveChecklist,
}: SplitReviewProps) {
  const [mobileTab, setMobileTab] = useState<"source" | "audit">("audit");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [linkedPulseId, setLinkedPulseId] = useState<string | null>(null);
  const [showPulseNote, setShowPulseNote] = useState(false);

  const firstMarkRefs = useRef<Record<string, HTMLElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const pulseTimerRef = useRef<number | null>(null);
  const linkPulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      if (linkPulseTimerRef.current !== null) {
        window.clearTimeout(linkPulseTimerRef.current);
      }
    };
  }, []);

  const sourceText = useMemo(
    () => [originalText, ...replyTexts].filter(Boolean).join("\n\n"),
    [originalText, replyTexts]
  );

  const { segments, quoteMatchCounts } = useMemo(
    () => buildHighlightSegments(sourceText, items, vagueTerms),
    [sourceText, items, vagueTerms]
  );

  const counts = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    for (const item of items) {
      if (item.status === "confirmed") confirmed += 1;
      else if (item.status === "unclear") unclear += 1;
      else missing += 1;
    }
    return { confirmed, unclear, missing };
  }, [items]);

  const triggerPulse = (id: string) => {
    setPulseId(null);
    setShowPulseNote(true);
    window.requestAnimationFrame(() => {
      setPulseId(id);
    });
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulseId(null);
      setShowPulseNote(false);
    }, 1500);
  };

  const triggerLinkedPulse = (id: string) => {
    setLinkedPulseId(null);
    window.requestAnimationFrame(() => {
      setLinkedPulseId(id);
    });
    if (linkPulseTimerRef.current !== null) {
      window.clearTimeout(linkPulseTimerRef.current);
    }
    linkPulseTimerRef.current = window.setTimeout(() => {
      setLinkedPulseId(null);
    }, 1050);
  };

  const handleSelectItem = (item: BriefItem) => {
    setActiveId(item.id);
    const hasLocatedMark = Boolean(
      item.status !== "missing" &&
        item.status !== "unverified" &&
        (quoteMatchCounts[item.id] ?? 0) > 0
    );

    if (!hasLocatedMark) {
      if (isMobileViewport()) setMobileTab("audit");
      triggerPulse(item.id);
      const cardEl = cardRefs.current[item.id];
      cardEl?.focus({ preventScroll: true });
      return;
    }

    setShowPulseNote(false);
    triggerLinkedPulse(item.id);
    if (isMobileViewport()) {
      setMobileTab("source");
    }

    window.requestAnimationFrame(() => {
      const markEl = firstMarkRefs.current[item.id];
      if (!markEl) return;
      markEl.scrollIntoView({
        block: "center",
        behavior: preferredScrollBehavior(),
      });
      markEl.focus({ preventScroll: true });
    });
  };

  const handleSelectMark = (itemId: string) => {
    setActiveId(itemId);
    setShowPulseNote(false);
    triggerLinkedPulse(itemId);
    onRightTabChange("audit");
    if (isMobileViewport()) {
      setMobileTab("audit");
    }

    window.requestAnimationFrame(() => {
      const cardEl = cardRefs.current[itemId];
      if (!cardEl) return;
      cardEl.scrollIntoView({
        block: "center",
        behavior: preferredScrollBehavior(),
      });
      cardEl.focus({ preventScroll: true });
    });
  };

  // Reset firstMarkRefs before rendering segments so removed marks don't linger.
  firstMarkRefs.current = {};

  const rightHeading =
    rightTab === "audit"
      ? "VERIFIED AUDIT"
      : rightTab === "deliverables"
      ? "DELIVERABLES & BRIEF"
      : "CLIENT QUESTIONS";

  return (
    <div className="workspace" data-mobile-tab={mobileTab}>
      <div className="mobile-top-controls">
        <div className="mobile-tabs" role="tablist" aria-label="Review panes">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "source"}
            onClick={() => setMobileTab("source")}
          >
            Original
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "audit"}
            onClick={() => setMobileTab("audit")}
          >
            Brief &amp; Audit
          </button>
        </div>

        <p className="mobile-count-strip" aria-label="Scope summary">
          {counts.confirmed} Confirmed · {counts.unclear} Unclear ·{" "}
          {counts.missing} Missing
        </p>
      </div>

      <div className="split-grid">
        {/* Left pane (42%): original client message with translucent <mark> highlights */}
        <section className="review-pane pane-source" aria-labelledby="source-heading">
          <div className="pane-header">
            <div className="pane-title-stack">
              <h2 className="pane-eyebrow" id="source-heading">
                ORIGINAL CLIENT MESSAGE
              </h2>
              <span className="pane-quiet-hint">
                Click any item to locate quote
              </span>
            </div>
            <div className="pane-meta-actions">
              <span className="mono-count">
                {sourceText.length.toLocaleString("en-US")} chars
              </span>
              <button
                type="button"
                className="btn-ghost-xs"
                onClick={onEditRequest}
              >
                Edit text
              </button>
            </div>
          </div>

          <div className="source-card">
            <div className="source-text-box" id="original-source-text">
              {segments.map((seg, idx) => {
                if (seg.type === "text") {
                  return <span key={`txt-${idx}-${seg.start}`}>{seg.text}</span>;
                }

                const { span } = seg;
                const isLinked = span.itemId !== null;
                const isFirstOccurrence = span.occurrence === 1;
                const isActive =
                  isLinked && activeId === span.itemId && isFirstOccurrence;
                const isPeek =
                  isLinked && peekId === span.itemId && !isActive;
                const isLinkedPulse =
                  isLinked && linkedPulseId === span.itemId && isFirstOccurrence;

                const className = `mark ${span.kind}${
                  isActive ? " active" : ""
                }${isPeek ? " peek" : ""}${
                  isLinkedPulse ? " link-pulse" : ""
                }`;

                if (!isLinked) {
                  return (
                    <mark
                      key={`mk-${idx}-${span.start}`}
                      className={className}
                      aria-label={span.label}
                      title={span.label}
                    >
                      {seg.text}
                    </mark>
                  );
                }

                const itemId = span.itemId!;
                return (
                  <mark
                    key={`mk-${idx}-${span.start}`}
                    ref={(el) => {
                      if (isFirstOccurrence) {
                        firstMarkRefs.current[itemId] = el;
                      }
                    }}
                    className={className}
                    tabIndex={0}
                    role="button"
                    data-item-id={itemId}
                    data-occurrence={span.occurrence}
                    aria-label={
                      span.totalOccurrences > 1
                        ? `${span.label} — occurrence ${span.occurrence} of ${span.totalOccurrences}`
                        : `${span.label} — activate to focus item`
                    }
                    onClick={() => handleSelectMark(itemId)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectMark(itemId);
                      }
                    }}
                    onMouseEnter={() => setPeekId(itemId)}
                    onMouseLeave={() => setPeekId(null)}
                    onFocus={() => setPeekId(itemId)}
                    onBlur={() => setPeekId(null)}
                  >
                    {seg.text}
                  </mark>
                );
              })}
            </div>

            {showPulseNote && (
              <p className="pulse-note" role="status">
                {UI_COPY.missingPulse}
              </p>
            )}
          </div>
        </section>

        {/* Right pane (58%): Audit | Deliverables | Questions */}
        <section className="review-pane pane-right" aria-labelledby="right-heading">
          <div className="pane-header pane-header-right">
            <h2 className="pane-eyebrow" id="right-heading">
              {rightHeading}
            </h2>

            <div
              className="segmented-tabs"
              role="tablist"
              aria-label="Review sections"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === "audit"}
                onClick={() => onRightTabChange("audit")}
              >
                Audit · {items.length}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === "deliverables"}
                onClick={() => onRightTabChange("deliverables")}
              >
                Deliverables · {checklist.length}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === "questions"}
                onClick={() => onRightTabChange("questions")}
              >
                Questions · {questions.length}
              </button>
            </div>
          </div>

          <div className="right-tab-body" key={rightTab}>
            {rightTab === "audit" && (
              <AuditList
                items={items}
                activeId={activeId}
                peekId={peekId}
                pulseId={pulseId}
                linkedPulseId={linkedPulseId}
                quoteMatchCounts={quoteMatchCounts}
                cardRefs={cardRefs}
                onSelectItem={handleSelectItem}
                onPeekItem={setPeekId}
                onUpdateItemValue={onUpdateItemValue}
              />
            )}

            {rightTab === "deliverables" && (
              <BriefEditor
                items={items}
                checklist={checklist}
                onUpdateItemValue={onUpdateItemValue}
                onAddItem={onAddItem}
                onToggleChecklist={onToggleChecklist}
                onUpdateChecklistLabel={onUpdateChecklistLabel}
                onAddChecklist={onAddChecklist}
                onRemoveChecklist={onRemoveChecklist}
              />
            )}

            {rightTab === "questions" && (
              <QuestionsPanel
                originalText={originalText}
                items={items}
                checklist={checklist}
                questions={questions}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
