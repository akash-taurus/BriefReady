"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  UI_COPY,
  buildDefaultChecklist,
  buildPrioritisedQuestions,
  formatBriefForCopy,
  formatQuestionsForCopy,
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
import { SplitReview, type ReviewTab } from "./SplitReview";
import { EditedTag, StatusBadge } from "./StatusBadge";
import { ThemeToggle } from "./ThemeToggle";

type Phase = "input" | "processing" | "review";

const WORKFLOW_STEPS = [
  { num: 1, label: "Paste" },
  { num: 2, label: "Extract" },
  { num: 3, label: "Verify" },
  { num: 4, label: "Edit" },
  { num: 5, label: "Copy" },
] as const;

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

export function BriefReadyApp() {
  const [phase, setPhase] = useState<Phase>("input");
  const [processingStep, setProcessingStep] = useState<1 | 2>(1);
  const [rightTab, setRightTab] = useState<ReviewTab>("audit");

  const [originalText, setOriginalText] = useState("");
  const [items, setItems] = useState<BriefItem[]>([]);
  const [vagueTerms, setVagueTerms] = useState<string[]>([]);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [apiQuestions, setApiQuestions] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<"questions" | "brief" | null>(
    null
  );
  const [savedFlash, setSavedFlash] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const verifyTimerRef = useRef<number | null>(null);
  const extractTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const savedFlashTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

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
      if (extractTimerRef.current !== null) {
        window.clearTimeout(extractTimerRef.current);
      }
      if (verifyTimerRef.current !== null) {
        window.clearTimeout(verifyTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (savedFlashTimerRef.current !== null) {
        window.clearTimeout(savedFlashTimerRef.current);
      }
      abortRef.current?.abort();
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
      setSavedFlash(true);
      if (savedFlashTimerRef.current !== null) {
        window.clearTimeout(savedFlashTimerRef.current);
      }
      savedFlashTimerRef.current = window.setTimeout(() => {
        setSavedFlash(false);
      }, 1400);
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

  const activeStepNumber = useMemo(() => {
    if (phase === "input") return 1;
    if (phase === "processing") return processingStep === 1 ? 2 : 3;
    if (rightTab === "questions" || copiedTarget !== null) return 5;
    return 4;
  }, [phase, processingStep, rightTab, copiedTarget]);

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
      setValidationError(UI_COPY.tooLong);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase("processing");
    setProcessingStep(1);
    const extractStartedAt = Date.now();

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalText }),
        signal: controller.signal,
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

      const data: unknown = await response.json();
      if (controller.signal.aborted) return;

      if (!isValidExtractResponse(data)) {
        setApiError(UI_COPY.retryBanner);
        setPhase("input");
        return;
      }

      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // Ensure Step 1 (Extract) remains readable long enough for the user to see it.
      const remainingExtractMs = reduceMotion
        ? 0
        : Math.max(0, 650 - (Date.now() - extractStartedAt));
      if (remainingExtractMs > 0) {
        await new Promise<void>((resolve) => {
          extractTimerRef.current = window.setTimeout(resolve, remainingExtractMs);
        });
      }
      if (controller.signal.aborted) return;

      // Move to Step 2 (Verify) and hold briefly so verification is clearly visible.
      setProcessingStep(2);

      await new Promise<void>((resolve) => {
        if (reduceMotion) {
          resolve();
          return;
        }
        verifyTimerRef.current = window.setTimeout(resolve, 850);
      });

      if (controller.signal.aborted) return;

      setItems(data.items);
      setVagueTerms(data.vagueTerms);
      setMissingFields(data.missingFields);
      setApiQuestions(data.questions);
      setChecklist(buildDefaultChecklist(data.items));
      setRightTab("audit");
      setPhase("review");
    } catch {
      if (controller.signal.aborted) return;
      // Network/offline error: preserve textarea text and show retry banner.
      setApiError(UI_COPY.retryBanner);
      setPhase("input");
    }
  };

  const handleCancelProcessing = () => {
    abortRef.current?.abort();
    if (extractTimerRef.current !== null) {
      window.clearTimeout(extractTimerRef.current);
      extractTimerRef.current = null;
    }
    if (verifyTimerRef.current !== null) {
      window.clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
    setPhase("input");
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
    setCopiedTarget(null);
    setRightTab("audit");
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

  const handleCopy = async (target: "questions" | "brief") => {
    const text =
      target === "questions"
        ? formatQuestionsForCopy(prioritisedQuestions)
        : formatBriefForCopy({ originalText, items, checklist });
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedTarget(target);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
    }, 2000);
  };

  return (
    <div className={`app-shell${phase === "review" ? " review-shell" : ""}`}>
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand-lockup">
            <svg
              className="brand-icon"
              width="20"
              height="20"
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
            <span className="brand-name">BriefReady</span>
            <span className="version-pill">BETA</span>
          </div>

          <nav className="stepper-pill" aria-label="Workflow steps">
            {WORKFLOW_STEPS.map((step, idx) => {
              const isCompleted = step.num < activeStepNumber;
              const isActive = step.num === activeStepNumber;
              return (
                <div key={step.num} className="stepper-segment">
                  {idx > 0 && (
                    <span className="stepper-arrow" aria-hidden="true">
                      →
                    </span>
                  )}
                  <span
                    className={`stepper-item${isActive ? " active" : ""}${
                      isCompleted ? " done" : ""
                    }`}
                    aria-current={isActive ? "step" : undefined}
                  >
                    {isCompleted ? (
                      <svg
                        className="step-check"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                    ) : (
                      <span className="step-num">{step.num}</span>
                    )}
                    <span>{step.label}</span>
                  </span>
                </div>
              );
            })}
          </nav>

          <div className="nav-actions">
            {phase === "review" && (
              <button
                type="button"
                className="nav-btn"
                onClick={handleClear}
              >
                + New
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className={phase === "review" ? "main-review" : "main-centered"}
      >
        {phase === "input" || phase === "processing" ? (
          <InputPanel
            value={originalText}
            onChange={handleTextChange}
            onAnalyze={handleAnalyze}
            onRetry={handleAnalyze}
            onCancel={handleCancelProcessing}
            onClear={handleClear}
            phase={phase}
            processingStep={processingStep}
            validationError={validationError}
            apiError={apiError}
            hasPreviousReview={items.length > 0}
            onReturnToReview={() => setPhase("review")}
          />
        ) : (
          <SplitReview
            originalText={originalText}
            items={items}
            vagueTerms={vagueTerms}
            checklist={checklist}
            questions={prioritisedQuestions}
            rightTab={rightTab}
            onRightTabChange={setRightTab}
            onEditRequest={() => setPhase("input")}
            onUpdateItemValue={handleUpdateItemValue}
            onAddItem={handleAddItem}
            onToggleChecklist={handleToggleChecklist}
            onUpdateChecklistLabel={handleUpdateChecklistLabel}
            onAddChecklist={handleAddChecklist}
            onRemoveChecklist={handleRemoveChecklist}
          />
        )}
      </main>

      {phase === "review" && (
        <div className="sticky-action-bar">
          <div className="sticky-action-inner">
            <div className="sticky-status" role="status" aria-live="polite">
              {copiedTarget ? (
                <span className="toast-copied">
                  <svg
                    className="badge-icon"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                  <span>Copied to clipboard</span>
                </span>
              ) : (
                <span className={`draft-saved${savedFlash ? " updated" : ""}`}>
                  <span className="live-dot" aria-hidden="true" />
                  <span>
                    {savedAt ? "Draft saved locally" : "Browser-only draft"}
                  </span>
                </span>
              )}
            </div>

            <div className="sticky-buttons">
              <button
                type="button"
                className="btn-outline-md"
                onClick={() => handleCopy("brief")}
              >
                {copiedTarget === "brief" ? (
                  <svg
                    className="btn-icon copied-check"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                ) : (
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
                    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                    <path d="M10.5 5.5V3.5a1.5 1.5 0 0 0-1.5-1.5H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2" />
                  </svg>
                )}
                <span>{copiedTarget === "brief" ? "Copied" : "Copy Brief"}</span>
              </button>
              <button
                type="button"
                className="btn-solid-md"
                onClick={() => handleCopy("questions")}
              >
                {copiedTarget === "questions" ? (
                  <svg
                    className="btn-icon copied-check"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                ) : (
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
                    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                    <path d="M10.5 5.5V3.5a1.5 1.5 0 0 0-1.5-1.5H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2" />
                  </svg>
                )}
                <span className="label-desktop">
                  {copiedTarget === "questions"
                    ? "Copied"
                    : "Copy for WhatsApp / Email"}
                </span>
                <span className="label-mobile">
                  {copiedTarget === "questions"
                    ? "Copied"
                    : "Copy for WhatsApp"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <div className="footer-legend" aria-label="Status legend">
          <StatusBadge status="confirmed" />
          <StatusBadge status="unclear" />
          <StatusBadge status="missing" />
          <StatusBadge status="unverified" />
          <EditedTag />
        </div>
        <p className="footer-note">
          Quotes prove verbatim words — review meaning alongside each quote ·
          Browser-only drafts · No sign-in required
        </p>
      </footer>
    </div>
  );
}
