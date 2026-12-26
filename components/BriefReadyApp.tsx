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
import { briefItemsToRaw } from "@/lib/replyItems";
import { downloadTextFile, formatSignOffMarkdown } from "@/lib/signoff";
import {
  createEmptyJob,
  isValidBriefItem,
  loadWorkspace,
  removeJobFromWorkspace,
  saveWorkspace,
} from "@/lib/storage";
import type {
  BriefItem,
  ConflictChoice,
  ExtractResponse,
  JobRecord,
  JobStatus,
  JobWorkspace,
  OutOfScopeItem,
  ReplyDiff,
} from "@/lib/types";
import { applyConflictChoice, diffBrief } from "@/lib/verification";
import { parseWhatsAppExport } from "@/lib/whatsapp";
import {
  CLIENT_MAX_INPUT_CHARS,
  CLIENT_MIN_INPUT_CHARS,
  InputPanel,
} from "./InputPanel";
import { JobBar } from "./JobBar";
import { OutOfScopeList } from "./OutOfScopeList";
import { ReplyDiffPanel } from "./ReplyDiffPanel";
import { SignOffPrint } from "./SignOffPrint";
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

const T10_REPLY = `Hey, answering your questions:
1. We need 4 pages: Home, Menu, About, Contact.
2. Launch deadline is 20 July 2026.
3. I will send all copy and photos by 5 July 2026.`;

function isValidOutOfScopeItem(value: unknown): value is OutOfScopeItem {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.value === "string" &&
    typeof obj.status === "string" &&
    (obj.sourceQuote === null || typeof obj.sourceQuote === "string")
  );
}

function isValidExtractResponse(data: unknown): data is ExtractResponse {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  const outOfScopeOk =
    obj.outOfScope === undefined ||
    (Array.isArray(obj.outOfScope) && obj.outOfScope.every(isValidOutOfScopeItem));
  return (
    Array.isArray(obj.items) &&
    obj.items.every(isValidBriefItem) &&
    Array.isArray(obj.vagueTerms) &&
    obj.vagueTerms.every((v) => typeof v === "string") &&
    Array.isArray(obj.missingFields) &&
    obj.missingFields.every((v) => typeof v === "string") &&
    Array.isArray(obj.questions) &&
    obj.questions.every((v) => typeof v === "string") &&
    outOfScopeOk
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

function snapshotJob(params: {
  job: JobRecord;
  originalText: string;
  items: BriefItem[];
  checklist: ChecklistItem[];
  outOfScope: OutOfScopeItem[];
  questions: string[];
  vagueTerms: string[];
  missingFields: string[];
  replyTexts: string[];
}): JobRecord {
  return {
    ...params.job,
    originalText: params.originalText,
    items: params.items,
    checklist: params.checklist,
    outOfScope: params.outOfScope,
    questions: params.questions,
    vagueTerms: params.vagueTerms,
    missingFields: params.missingFields,
    replyTexts: params.replyTexts,
    savedAt: new Date().toISOString(),
  };
}

export function BriefReadyApp() {
  const [phase, setPhase] = useState<Phase>("input");
  const [processingStep, setProcessingStep] = useState<1 | 2>(1);
  const [rightTab, setRightTab] = useState<ReviewTab>("audit");

  const [workspace, setWorkspace] = useState<JobWorkspace>({
    version: 1,
    activeJobId: null,
    jobs: [],
    savedAt: new Date().toISOString(),
  });
  const [originalText, setOriginalText] = useState("");
  const [items, setItems] = useState<BriefItem[]>([]);
  const [vagueTerms, setVagueTerms] = useState<string[]>([]);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [apiQuestions, setApiQuestions] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [outOfScope, setOutOfScope] = useState<OutOfScopeItem[]>([]);
  const [replyTexts, setReplyTexts] = useState<string[]>([]);
  const [replyDraft, setReplyDraft] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replyDiff, setReplyDiff] = useState<ReplyDiff | null>(null);
  const [analyzingReply, setAnalyzingReply] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [txtNotice, setTxtNotice] = useState<string | null>(null);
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

  const activeJob =
    workspace.jobs.find((job) => job.id === workspace.activeJobId) ?? null;

  const applyJob = (job: JobRecord | null) => {
    if (!job) {
      setOriginalText("");
      setItems([]);
      setVagueTerms([]);
      setMissingFields([]);
      setApiQuestions([]);
      setChecklist([]);
      setOutOfScope([]);
      setReplyTexts([]);
      setReplyDraft("");
      setReplyDiff(null);
      setSavedAt(null);
      setPhase("input");
      return;
    }
    setOriginalText(job.originalText);
    setItems(job.items);
    setVagueTerms(job.vagueTerms);
    setMissingFields(job.missingFields);
    setApiQuestions(job.questions);
    setChecklist(job.checklist);
    setOutOfScope(job.outOfScope);
    setReplyTexts(job.replyTexts);
    setReplyDraft("");
    setReplyDiff(null);
    setSavedAt(job.savedAt);
    setPhase(job.items.length > 0 && job.originalText.trim().length > 0 ? "review" : "input");
  };

  useEffect(() => {
    const loaded = loadWorkspace();
    setWorkspace(loaded);
    const current =
      loaded.jobs.find((job) => job.id === loaded.activeJobId) ?? loaded.jobs[0] ?? null;
    applyJob(current);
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

  useEffect(() => {
    if (!hydrated || !activeJob) return;
    const nextJob = snapshotJob({
      job: activeJob,
      originalText,
      items,
      checklist,
      outOfScope,
      questions: apiQuestions,
      vagueTerms,
      missingFields,
      replyTexts,
    });
    const nextWorkspace: JobWorkspace = {
      version: 1,
      activeJobId: activeJob.id,
      jobs: workspace.jobs.map((job) => (job.id === activeJob.id ? nextJob : job)),
      savedAt: nextJob.savedAt,
    };
    const ok = saveWorkspace(nextWorkspace);
    if (ok) {
      setWorkspace(nextWorkspace);
      setSavedAt(nextJob.savedAt);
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
    originalText,
    items,
    apiQuestions,
    vagueTerms,
    missingFields,
    checklist,
    outOfScope,
    replyTexts,
    workspace.activeJobId,
    activeJob?.title,
    activeJob?.status,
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

  const ensureActiveJob = (): JobRecord => {
    if (activeJob) return activeJob;
    const job = createEmptyJob("Job 1");
    const next: JobWorkspace = {
      version: 1,
      activeJobId: job.id,
      jobs: [...workspace.jobs, job],
      savedAt: job.savedAt,
    };
    setWorkspace(next);
    saveWorkspace(next);
    return job;
  };

  const extractText = async (text: string): Promise<ExtractResponse | null> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const response = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ originalText: text }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 400) {
        setValidationError(UI_COPY.tooShort);
        return null;
      }
      if (response.status === 413) {
        setValidationError(UI_COPY.tooLong);
        return null;
      }
      setApiError(UI_COPY.retryBanner);
      return null;
    }
    const data: unknown = await response.json();
    if (controller.signal.aborted) return null;
    if (!isValidExtractResponse(data)) {
      setApiError(UI_COPY.retryBanner);
      return null;
    }
    return data;
  };

  const handleAnalyze = async () => {
    setValidationError(null);
    setApiError(null);
    setTxtNotice(null);

    const trimmedLength = originalText.trim().length;
    if (trimmedLength < CLIENT_MIN_INPUT_CHARS) {
      setValidationError(UI_COPY.tooShort);
      return;
    }

    if (originalText.length > CLIENT_MAX_INPUT_CHARS) {
      setValidationError(UI_COPY.tooLong);
      return;
    }

    ensureActiveJob();
    setPhase("processing");
    setProcessingStep(1);
    const extractStartedAt = Date.now();

    try {
      const data = await extractText(originalText);
      if (!data) {
        setPhase("input");
        return;
      }

      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const remainingExtractMs = reduceMotion
        ? 0
        : Math.max(0, 650 - (Date.now() - extractStartedAt));
      if (remainingExtractMs > 0) {
        await new Promise<void>((resolve) => {
          extractTimerRef.current = window.setTimeout(resolve, remainingExtractMs);
        });
      }

      setProcessingStep(2);
      await new Promise<void>((resolve) => {
        if (reduceMotion) {
          resolve();
          return;
        }
        verifyTimerRef.current = window.setTimeout(resolve, 850);
      });

      setItems(data.items);
      setVagueTerms(data.vagueTerms);
      setMissingFields(data.missingFields);
      setApiQuestions(data.questions);
      setChecklist(buildDefaultChecklist(data.items));
      setOutOfScope(data.outOfScope ?? []);
      setReplyTexts([]);
      setReplyDiff(null);
      setRightTab("audit");
      setPhase("review");
    } catch {
      setApiError(UI_COPY.retryBanner);
      setPhase("input");
    }
  };

  const handleAnalyzeReply = async () => {
    setReplyError(null);
    const trimmed = replyDraft.trim();
    if (trimmed.length < CLIENT_MIN_INPUT_CHARS) {
      setReplyError(UI_COPY.replyTooShort);
      return;
    }
    if (replyDraft.length > CLIENT_MAX_INPUT_CHARS) {
      setReplyError(UI_COPY.tooLong);
      return;
    }

    setAnalyzingReply(true);
    try {
      const data = await extractText(replyDraft);
      if (!data) {
        setReplyError(UI_COPY.retryBanner);
        return;
      }
      const diff = diffBrief(items, briefItemsToRaw(data.items), replyDraft, {
        existingOutOfScope: outOfScope,
        replyOutOfScope: (data.outOfScope ?? []).map((item) => ({
          id: item.id,
          value: item.value,
          sourceQuote: item.sourceQuote,
          status: item.status,
          editedByUser: item.editedByUser,
        })),
        jobStatus: activeJob?.status,
      });
      setReplyDiff(diff);
      setItems(diff.items);
      setOutOfScope(diff.outOfScope);
      setReplyTexts((prev) => [...prev, replyDraft]);
      setChecklist((prev) => {
        const generated = buildDefaultChecklist(diff.items);
        const kept = prev.filter((entry) => entry.editedByUser);
        const seen = new Set(kept.map((entry) => entry.label.toLowerCase()));
        return [
          ...kept,
          ...generated.filter((entry) => !seen.has(entry.label.toLowerCase())),
        ];
      });
      setApiQuestions(data.questions);
    } catch {
      setReplyError(UI_COPY.retryBanner);
    } finally {
      setAnalyzingReply(false);
    }
  };

  const handleConflictChoice = (itemId: string, choice: ConflictChoice) => {
    if (!replyDiff) return;
    const next = applyConflictChoice(replyDiff, itemId, choice);
    setReplyDiff(next);
    setItems(next.items);
    setOutOfScope(next.outOfScope);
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
    setOutOfScope([]);
    setReplyTexts([]);
    setReplyDraft("");
    setReplyDiff(null);
    setSavedAt(null);
    setValidationError(null);
    setApiError(null);
    setTxtNotice(null);
    setCopiedTarget(null);
    setRightTab("audit");
    setPhase("input");
  };

  const handleCreateJob = () => {
    const job = createEmptyJob(`Job ${workspace.jobs.length + 1}`);
    const next: JobWorkspace = {
      version: 1,
      activeJobId: job.id,
      jobs: [...workspace.jobs, job],
      savedAt: job.savedAt,
    };
    setWorkspace(next);
    saveWorkspace(next);
    applyJob(job);
  };

  const handleSelectJob = (id: string) => {
    const job = workspace.jobs.find((entry) => entry.id === id);
    if (!job) return;
    setWorkspace((prev) => ({ ...prev, activeJobId: id }));
    applyJob(job);
  };

  const handleRenameJob = (id: string, title: string) => {
    setWorkspace((prev) => ({
      ...prev,
      jobs: prev.jobs.map((job) => (job.id === id ? { ...job, title } : job)),
    }));
  };

  const handleStatusChange = (id: string, status: JobStatus) => {
    setWorkspace((prev) => ({
      ...prev,
      jobs: prev.jobs.map((job) => (job.id === id ? { ...job, status } : job)),
    }));
  };

  const handleDeleteJob = (id: string) => {
    const next = removeJobFromWorkspace(workspace, id);
    if (next === workspace) return;
    setWorkspace(next);
    saveWorkspace(next);
    if (workspace.activeJobId === id) {
      const nextActive =
        next.jobs.find((job) => job.id === next.activeJobId) ?? null;
      applyJob(nextActive);
    }
  };

  const handleUploadTxt = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = parseWhatsAppExport(raw);
      if (parsed.error) {
        setTxtNotice(parsed.error);
        return;
      }
      setOriginalText(parsed.text);
      setTxtNotice(parsed.truncated ? UI_COPY.txtTruncated : null);
      setValidationError(null);
    } catch {
      setTxtNotice(UI_COPY.txtFail);
    }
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
    if (target === "questions" && activeJob && activeJob.status === "draft") {
      handleStatusChange(activeJob.id, "awaiting");
    }
    setCopiedTarget(target);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
    }, 2000);
  };

  const handleDownloadMarkdown = () => {
    const markdown = formatSignOffMarkdown({
      title: activeJob?.title ?? "Project brief",
      status: activeJob?.status ?? "draft",
      originalText,
      replyTexts,
      items,
      checklist,
      outOfScope,
    });
    const ok = downloadTextFile(
      `${(activeJob?.title ?? "briefready-signoff").replace(/\s+/g, "-")}.md`,
      markdown
    );
    if (!ok) setApiError(UI_COPY.exportFail);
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
                onClick={handleCreateJob}
              >
                + New
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="workspace-body">
        <JobBar
          jobs={workspace.jobs}
          activeJobId={workspace.activeJobId}
          onSelect={handleSelectJob}
          onCreate={handleCreateJob}
          onRename={handleRenameJob}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteJob}
        />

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
              onUploadTxt={handleUploadTxt}
              txtNotice={txtNotice}
            />
          ) : (
          <>
            <SplitReview
              originalText={originalText}
              replyTexts={replyTexts}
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
            <OutOfScopeList items={outOfScope} />
            <ReplyDiffPanel
              replyText={replyDraft}
              onReplyTextChange={setReplyDraft}
              onAnalyzeReply={handleAnalyzeReply}
              replyError={replyError}
              analyzing={analyzingReply}
              confirmedJob={activeJob?.status === "confirmed"}
              diff={replyDiff}
              onConflictChoice={handleConflictChoice}
            />
            <div className="reply-sample-row">
              <button
                type="button"
                className="sample-chip"
                onClick={() => setReplyDraft(T10_REPLY)}
              >
                Try T10 reply
              </button>
            </div>
            <SignOffPrint
              title={activeJob?.title ?? "Project brief"}
              status={activeJob?.status ?? "draft"}
              originalText={originalText}
              replyTexts={replyTexts}
              items={items}
              checklist={checklist}
              outOfScope={outOfScope}
            />
          </>
          )}
        </main>
      </div>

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
                    {savedAt ? "Job saved locally" : "Browser-only jobs"}
                  </span>
                </span>
              )}
            </div>

            <div className="sticky-buttons">
              <button
                type="button"
                className="btn-outline-md"
                onClick={handleDownloadMarkdown}
              >
                {UI_COPY.downloadMarkdown}
              </button>
              <button
                type="button"
                className="btn-outline-md"
                onClick={() => window.print()}
              >
                {UI_COPY.printSignOff}
              </button>
              <button
                type="button"
                className="btn-outline-md"
                onClick={() => handleCopy("brief")}
              >
                <span>{copiedTarget === "brief" ? "Copied" : "Copy Brief"}</span>
              </button>
              <button
                type="button"
                className="btn-solid-md"
                onClick={() => handleCopy("questions")}
              >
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
          Browser-only jobs · No sign-in required
        </p>
      </footer>
    </div>
  );
}
