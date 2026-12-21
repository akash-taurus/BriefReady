"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  UI_COPY,
  buildDefaultChecklist,
  buildPrioritisedQuestions,
  type ChecklistItem,
} from "@/lib/copy";
import {
  clearDraft,
  isValidBriefItem,
  loadDraft,
  saveDraft,
} from "@/lib/storage";
import type { BriefItem, ExtractResponse } from "@/lib/types";
import {
  CLIENT_MAX_INPUT_CHARS,
  CLIENT_MIN_INPUT_CHARS,
  InputPanel,
} from "./InputPanel";
import { QuestionsPanel } from "./QuestionsPanel";
import { SplitReview } from "./SplitReview";
import { EditedTag, StatusBadge } from "./StatusBadge";
import { ThemeToggle } from "./ThemeToggle";

type Phase = "input" | "processing" | "review";

function isValidExtractResponse(data: unknown): data is ExtractResponse {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  return (
    Array.isArray(obj.items) &&
    obj.items.every(isValidBriefItem) &&
    Array.isArray(obj.vagueTerms) &&
    obj.vagueTerms.every((v) => typeof v === "string") &&
    Array.isArray(obj.missingFields) &&
    obj.missingFields.every((v) => typeof v === "string") &&
    Array.isArray(obj.questions) &&
    obj.questions.every((v) => typeof v === "string")
  );
}

export function BriefReadyApp() {
  const [phase, setPhase] = useState<Phase>("input");
  const [processingStep, setProcessingStep] = useState<1 | 2>(1);

  const [originalText, setOriginalText] = useState("");
  const [items, setItems] = useState<BriefItem[]>([]);
  const [vagueTerms, setVagueTerms] = useState<string[]>([]);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [apiQuestions, setApiQuestions] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const verifyTimerRef = useRef<number | null>(null);

  // Restore saved browser draft safely on mount (bad shape -> clean input state).
  useEffect(() => {
    const draft = loadDraft();
    if (draft && draft.items.length > 0 && draft.originalText.trim().length > 0) {
      setOriginalText(draft.originalText);
      setItems(draft.items);
      setVagueTerms(draft.vagueTerms ?? []);
      setMissingFields(draft.missingFields ?? []);
      setApiQuestions(draft.questions ?? []);
      setChecklist(draft.checklist ?? buildDefaultChecklist(draft.items));
      setSavedAt(draft.savedAt);
      setPhase("review");
    }
    setHydrated(true);

    return () => {
      if (verifyTimerRef.current !== null) {
        window.clearTimeout(verifyTimerRef.current);
      }
    };
  }, []);

  // Persist every change in review phase to browser-only localStorage.
  useEffect(() => {
    if (!hydrated || phase !== "review" || items.length === 0) return;
    const now = new Date().toISOString();
    const ok = saveDraft({
      originalText,
      items,
      savedAt: now,
      questions: apiQuestions,
      vagueTerms,
      missingFields,
      checklist,
    });
    if (ok) {
      setSavedAt(now);
    }
  }, [
    hydrated,
    phase,
    originalText,
    items,
    apiQuestions,
    vagueTerms,
    missingFields,
    checklist,
  ]);

  const prioritisedQuestions = useMemo(
    () => buildPrioritisedQuestions(items, apiQuestions),
    [items, apiQuestions]
  );

  const counts = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    let edited = 0;
    for (const item of items) {
      if (item.status === "confirmed") confirmed += 1;
      else if (item.status === "unclear") unclear += 1;
      else missing += 1;
      if (item.editedByUser) edited += 1;
    }
    return { confirmed, unclear, missing, edited };
  }, [items]);

  const handleAnalyze = async () => {
    setValidationError(null);
    setApiError(null);

    const trimmedLength = originalText.trim().length;
    if (trimmedLength < CLIENT_MIN_INPUT_CHARS) {
      // K1a guard: NO /api/extract call for empty or very short input.
      setValidationError(UI_COPY.tooShort);
      return;
    }

    if (originalText.length > CLIENT_MAX_INPUT_CHARS) {
      // Guard oversized input client-side while preserving textarea text.
      setValidationError(UI_COPY.tooLong);
      return;
    }

    setPhase("processing");
    setProcessingStep(1);

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalText }),
      });

      if (!response.ok) {
        if (response.status === 400) {
          setValidationError(UI_COPY.tooShort);
          setPhase("input");
          return;
        }
        if (response.status === 413) {
          setValidationError(UI_COPY.tooLong);
          setPhase("input");
          return;
        }
        setApiError(UI_COPY.retryBanner);
        setPhase("input");
        return;
      }

      // Move to step 2 (Verifying…) before rendering any extracted items.
      setProcessingStep(2);

      const data: unknown = await response.json();
      if (!isValidExtractResponse(data)) {
        setApiError(UI_COPY.retryBanner);
        setPhase("input");
        return;
      }

      // Brief deliberate step transition so Extracting -> Verifying is perceivable.
      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      await new Promise<void>((resolve) => {
        if (reduceMotion) {
          resolve();
          return;
        }
        verifyTimerRef.current = window.setTimeout(resolve, 180);
      });

      setItems(data.items);
      setVagueTerms(data.vagueTerms);
      setMissingFields(data.missingFields);
      setApiQuestions(data.questions);
      setChecklist(buildDefaultChecklist(data.items));
      setPhase("review");
    } catch {
      // Network/offline error: preserve textarea text and show retry banner.
      setApiError(UI_COPY.retryBanner);
      setPhase("input");
    }
  };

  const handleClear = () => {
    setOriginalText("");
    setItems([]);
    setVagueTerms([]);
    setMissingFields([]);
    setApiQuestions([]);
    setChecklist([]);
    setSavedAt(null);
    setValidationError(null);
    setApiError(null);
    clearDraft();
    setPhase("input");
  };

  const handleUpdateItemValue = (id: string, nextValue: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, value: nextValue, editedByUser: true }
          : item
      )
    );
  };

  const handleAddItem = (field: string, value: string) => {
    const newItem: BriefItem = {
      id: `user-${Date.now()}`,
      field,
      value,
      status: "missing",
      sourceQuote: null,
      numbersOrDates: [],
      editedByUser: true,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((entry) =>
        entry.id === id ? { ...entry, checked: !entry.checked } : entry
      )
    );
  };

  const handleUpdateChecklistLabel = (id: string, nextLabel: string) => {
    setChecklist((prev) =>
      prev.map((entry) =>
        entry.id === id
          ? { ...entry, label: nextLabel, editedByUser: true }
          : entry
      )
    );
  };

  const handleAddChecklist = (label: string) => {
    setChecklist((prev) => [
      ...prev,
      {
        id: `chk-user-${Date.now()}`,
        label,
        checked: false,
        editedByUser: true,
      },
    ]);
  };

  const handleRemoveChecklist = (id: string) => {
    setChecklist((prev) => prev.filter((entry) => entry.id !== id));
  };

  const handleTextChange = (next: string) => {
    setOriginalText(next);
    if (validationError) setValidationError(null);
    if (apiError) setApiError(null);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <div className="brand-row">
            <h1 className="brand-title">BriefReady</h1>
            <p className="brand-flow">
              Paste → Extract → Verify → Review/Edit → Copy
            </p>
          </div>
          <div className="exhibit-rule" aria-hidden="true" />
          <p className="brand-sub">
            Turn vague client messages into evidence-grounded project briefs — every claim backed by a verbatim quote or left as “To be confirmed”.
          </p>
        </div>

        <div className="header-actions">
          {phase === "review" && (
            <button
              type="button"
              className="btn sm"
              onClick={() => setPhase("input")}
            >
              Edit request
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <div className="legend-bar" aria-label="Status legend">
        <StatusBadge status="confirmed" />
        <StatusBadge status="unclear" />
        <StatusBadge status="missing" />
        <StatusBadge status="unverified" />
        <EditedTag />
        {phase === "review" && savedAt && (
          <span className="legend-note">
            Saved locally in browser
          </span>
        )}
      </div>

      <main id="main-content">
        {phase === "input" || phase === "processing" ? (
          <InputPanel
            value={originalText}
            onChange={handleTextChange}
            onAnalyze={handleAnalyze}
            onRetry={handleAnalyze}
            onClear={handleClear}
            phase={phase}
            processingStep={processingStep}
            validationError={validationError}
            apiError={apiError}
            hasPreviousReview={items.length > 0}
            onReturnToReview={() => setPhase("review")}
          />
        ) : (
          <>
            <div className="review-toolbar">
              <div className="summary-counts" aria-label="Scope summary">
                <span className="summary-chip">
                  ✓ {counts.confirmed} Confirmed
                </span>
                <span className="summary-chip">
                  ⚠ {counts.unclear} Unclear
                </span>
                <span className="summary-chip">
                  ? {counts.missing} To be confirmed
                </span>
                {counts.edited > 0 && (
                  <span className="summary-chip">
                    {counts.edited} Edited
                  </span>
                )}
              </div>

              <button
                type="button"
                className="btn ghost sm"
                onClick={handleClear}
              >
                Start fresh
              </button>
            </div>

            <SplitReview
              originalText={originalText}
              items={items}
              vagueTerms={vagueTerms}
              checklist={checklist}
              onUpdateItemValue={handleUpdateItemValue}
              onAddItem={handleAddItem}
              onToggleChecklist={handleToggleChecklist}
              onUpdateChecklistLabel={handleUpdateChecklistLabel}
              onAddChecklist={handleAddChecklist}
              onRemoveChecklist={handleRemoveChecklist}
            />

            <QuestionsPanel
              originalText={originalText}
              items={items}
              checklist={checklist}
              questions={prioritisedQuestions}
            />
          </>
        )}
      </main>

      <footer className="app-footer">
        <span>
          A matching quote proves the words exist verbatim in the message — review the meaning alongside each quote.
        </span>
        <span>Browser-only drafts · No sign-in required</span>
      </footer>
    </div>
  );
}
