"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { UI_COPY, type ChecklistItem } from "@/lib/copy";
import { buildHighlightSegments } from "@/lib/highlight";
import type { BriefItem } from "@/lib/types";
import { AuditList } from "./AuditList";
import { BriefEditor } from "./BriefEditor";

interface SplitReviewProps {
  originalText: string;
  items: BriefItem[];
  vagueTerms: string[];
  checklist: ChecklistItem[];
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
  items,
  vagueTerms,
  checklist,
  onUpdateItemValue,
  onAddItem,
  onToggleChecklist,
  onUpdateChecklistLabel,
  onAddChecklist,
  onRemoveChecklist,
}: SplitReviewProps) {
  const [rightMode, setRightMode] = useState<"audit" | "edit">("audit");
  const [mobileTab, setMobileTab] = useState<"source" | "audit">("audit");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [showPulseNote, setShowPulseNote] = useState(false);

  const firstMarkRefs = useRef<Record<string, HTMLElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const { segments, quoteMatchCounts } = useMemo(
    () => buildHighlightSegments(originalText, items, vagueTerms),
    [originalText, items, vagueTerms]
  );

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

  const handleSelectItem = (item: BriefItem) => {
    setActiveId(item.id);
    const hasLocatedMark = Boolean(
      item.status !== "missing" &&
        item.status !== "unverified" &&
        (quoteMatchCounts[item.id] ?? 0) > 0
    );

    if (!hasLocatedMark) {
      // Missing/unverified item: absence is the signal — pulse card + calm note.
      if (isMobileViewport()) setMobileTab("audit");
      triggerPulse(item.id);
      const cardEl = cardRefs.current[item.id];
      cardEl?.focus({ preventScroll: true });
      return;
    }

    setShowPulseNote(false);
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
    setRightMode("audit");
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

  return (
    <div className="workspace" data-mobile-tab={mobileTab}>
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

      <div className="split-grid">
        {/* Left pane: verbatim original request with Evidence Lens <mark> highlights */}
        <section className="panel panel-source" aria-labelledby="source-heading">
          <div className="source-header">
            <p className="section-label" id="source-heading">
              Original request
            </p>
            <span className="duplicate-hint">
              {originalText.length.toLocaleString("en-US")} chars
            </span>
          </div>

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

              const className = `mark ${span.kind}${
                isActive ? " active" : ""
              }${isPeek ? " peek" : ""}`;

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

          <p className="source-legend">
            <span className="source-underline-demo confirmed">Solid teal</span> =
            quote found ·{" "}
            <span className="source-underline-demo vague">dashed amber</span> =
            vague wording. Click any highlight or card to jump between them.
          </p>
        </section>

        {/* Right pane: Audit <-> Editable Brief */}
        <section className="panel panel-right" aria-labelledby="right-heading">
          <div className="right-header">
            <p className="section-label" id="right-heading">
              {rightMode === "audit" ? "Evidence audit" : "Editable brief"}
            </p>

            <div
              className="mode-switch"
              role="tablist"
              aria-label="Right panel mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rightMode === "audit"}
                onClick={() => setRightMode("audit")}
              >
                Audit
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightMode === "edit"}
                onClick={() => setRightMode("edit")}
              >
                Editable Brief
              </button>
            </div>
          </div>

          {rightMode === "audit" ? (
            <AuditList
              items={items}
              activeId={activeId}
              peekId={peekId}
              pulseId={pulseId}
              quoteMatchCounts={quoteMatchCounts}
              cardRefs={cardRefs}
              onSelectItem={handleSelectItem}
              onPeekItem={setPeekId}
              onSwitchToEdit={() => setRightMode("edit")}
            />
          ) : (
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
        </section>
      </div>
    </div>
  );
}
