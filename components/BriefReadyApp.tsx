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
import { normalize } from "@/lib/normalize";
import { briefItemsToRaw } from "@/lib/replyItems";
import { SAMPLE_WHATSAPP_TXT_EXPORT } from "@/lib/samples";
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
import {
  MAX_UPLOAD_TAIL_BYTES,
  isLikelyBinaryBytes,
  parseWhatsAppExport,
} from "@/lib/whatsapp";
import {
  CLIENT_MAX_INPUT_CHARS,
  CLIENT_MIN_INPUT_CHARS,
  InputPanel,
} from "./InputPanel";
import { BrandLockup } from "./BrandLockup";
import { JobBar } from "./JobBar";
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

function areBriefItemsEquivalent(
  left: readonly BriefItem[],
  right: readonly BriefItem[]
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (
      a.id !== b.id ||
      a.field !== b.field ||
      a.value !== b.value ||
      a.status !== b.status ||
      a.sourceQuote !== b.sourceQuote ||
      Boolean(a.editedByUser) !== Boolean(b.editedByUser)
    ) {
      return false;
    }
  }
  return true;
}

function areOutOfScopeEquivalent(
  left: readonly OutOfScopeItem[],
  right: readonly OutOfScopeItem[]
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (
      a.id !== b.id ||
      a.value !== b.value ||
      a.status !== b.status ||
      a.sourceQuote !== b.sourceQuote ||
      Boolean(a.editedByUser) !== Boolean(b.editedByUser)
    ) {
      return false;
    }
  }
  return true;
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
  replyDraft: string;
  replyDiff: ReplyDiff | null;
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
    replyDraft: params.replyDraft,
    replyDiff: params.replyDiff,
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
  const [replyNotice, setReplyNotice] = useState<string | null>(null);
  const [replyDiff, setReplyDiff] = useState<ReplyDiff | null>(null);
  const [analyzingReply, setAnalyzingReply] = useState(false);
  const [analyzingRequest, setAnalyzingRequest] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [txtNotice, setTxtNotice] = useState<string | null>(null);
  const [txtError, setTxtError] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<"questions" | "brief" | null>(
    null
  );
  const [savedFlash, setSavedFlash] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openActionMenu, setOpenActionMenu] = useState<"export" | "copy" | null>(
    null
  );

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDrawerOpen]);

  const verifyTimerRef = useRef<number | null>(null);
  const extractTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const savedFlashTimerRef = useRef<number | null>(null);
  const actionMenusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (phase !== "review") {
      setOpenActionMenu(null);
    }
  }, [phase]);

  useEffect(() => {
    if (!openActionMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        actionMenusRef.current &&
        target &&
        !actionMenusRef.current.contains(target)
      ) {
        setOpenActionMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenActionMenu(null);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openActionMenu]);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const replyAbortRef = useRef<AbortController | null>(null);
  const analyzeInFlightRef = useRef(false);
  const replyInFlightRef = useRef(false);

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
      setReplyError(null);
      setReplyNotice(null);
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
    setReplyDraft(job.replyDraft ?? "");
    setReplyDiff(job.replyDiff ?? null);
    setReplyError(null);
    setReplyNotice(null);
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
      analyzeAbortRef.current?.abort();
      replyAbortRef.current?.abort();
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
      replyDraft,
      replyDiff,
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
    replyDraft,
    replyDiff,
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

  const extractText = async (
    text: string,
    abortSlot: React.MutableRefObject<AbortController | null>
  ): Promise<{
    data: ExtractResponse | null;
    error: string | null;
    isValidation: boolean;
  }> => {
    abortSlot.current?.abort();
    const controller = new AbortController();
    abortSlot.current = controller;
    const response = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ originalText: text }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 400) {
        return { data: null, error: UI_COPY.tooShort, isValidation: true };
      }
      if (response.status === 413) {
        return { data: null, error: UI_COPY.tooLong, isValidation: true };
      }
      return { data: null, error: UI_COPY.retryBanner, isValidation: false };
    }
    const data: unknown = await response.json();
    if (controller.signal.aborted) {
      return { data: null, error: null, isValidation: false };
    }
    if (!isValidExtractResponse(data)) {
      return { data: null, error: UI_COPY.retryBanner, isValidation: false };
    }
    return { data, error: null, isValidation: false };
  };

  const handleAnalyze = async () => {
    if (analyzeInFlightRef.current || phase === "processing") return;
    setValidationError(null);
    setApiError(null);
    setTxtNotice(null);
    setTxtError(null);

    const trimmedLength = originalText.trim().length;
    if (trimmedLength < CLIENT_MIN_INPUT_CHARS) {
      setValidationError(UI_COPY.tooShort);
      return;
    }

    if (originalText.length > CLIENT_MAX_INPUT_CHARS) {
      setValidationError(UI_COPY.tooLong);
      return;
    }

    analyzeInFlightRef.current = true;
    setAnalyzingRequest(true);
    ensureActiveJob();
    setPhase("processing");
    setProcessingStep(1);
    const extractStartedAt = Date.now();

    try {
      const { data, error, isValidation } = await extractText(
        originalText,
        analyzeAbortRef
      );
      if (!data) {
        if (error) {
          if (isValidation) setValidationError(error);
          else setApiError(error);
        }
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
      if (analyzeAbortRef.current?.signal.aborted) return;

      setProcessingStep(2);
      await new Promise<void>((resolve) => {
        if (reduceMotion) {
          resolve();
          return;
        }
        verifyTimerRef.current = window.setTimeout(resolve, 850);
      });
      if (analyzeAbortRef.current?.signal.aborted) return;

      setItems(data.items);
      setVagueTerms(data.vagueTerms);
      setMissingFields(data.missingFields);
      setApiQuestions(data.questions);
      setChecklist(buildDefaultChecklist(data.items));
      setOutOfScope(data.outOfScope ?? []);
      setReplyTexts([]);
      setReplyDiff(null);
      setReplyNotice(null);
      setRightTab("audit");
      setPhase("review");
    } catch {
      if (analyzeAbortRef.current?.signal.aborted) return;
      setApiError(UI_COPY.retryBanner);
      setPhase("input");
    } finally {
      analyzeInFlightRef.current = false;
      setAnalyzingRequest(false);
    }
  };

  const handleAnalyzeReply = async () => {
    if (replyInFlightRef.current) return;
    setReplyError(null);
    setReplyNotice(null);
    const trimmed = replyDraft.trim();
    if (trimmed.length < CLIENT_MIN_INPUT_CHARS) {
      setReplyError(UI_COPY.replyTooShort);
      return;
    }
    if (replyDraft.length > CLIENT_MAX_INPUT_CHARS) {
      setReplyError(UI_COPY.tooLong);
      return;
    }

    const normDraft = normalize(replyDraft);
    const alreadySubmitted = replyTexts.some(
      (entry) => normalize(entry) === normDraft
    );
    const unchangedFromActiveDiff =
      replyDiff !== null &&
      normalize(replyDiff.replyText) === normDraft &&
      areBriefItemsEquivalent(items, replyDiff.items) &&
      areOutOfScopeEquivalent(outOfScope, replyDiff.outOfScope);
    if (alreadySubmitted && unchangedFromActiveDiff) {
      setReplyNotice(UI_COPY.replyAlreadyAnalyzed);
      return;
    }

    replyInFlightRef.current = true;
    setAnalyzingReply(true);
    try {
      const { data, error } = await extractText(replyDraft, replyAbortRef);
      if (!data) {
        if (error) setReplyError(error);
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

      const noItemDelta =
        alreadySubmitted &&
        diff.answered === 0 &&
        diff.clarified === 0 &&
        diff.conflicts === 0 &&
        areBriefItemsEquivalent(items, diff.items) &&
        areOutOfScopeEquivalent(outOfScope, diff.outOfScope);

      if (noItemDelta) {
        setReplyNotice(UI_COPY.replyAlreadyAnalyzed);
        return;
      }

      setReplyDiff(diff);
      setItems(diff.items);
      setOutOfScope(diff.outOfScope);
      setReplyTexts((prev) =>
        prev.some((entry) => normalize(entry) === normDraft)
          ? prev
          : [...prev, replyDraft]
      );
      setChecklist((prev) => {
        const generated = buildDefaultChecklist(diff.items);
        const kept = prev.filter((entry) => entry.editedByUser);
        const seen = new Set(kept.map((entry) => entry.label.toLowerCase()));
        return [
          ...kept,
          ...generated.filter((entry) => !seen.has(entry.label.toLowerCase())),
        ];
      });
      setApiQuestions([]);
    } catch {
      if (replyAbortRef.current?.signal.aborted) return;
      setReplyError(UI_COPY.retryBanner);
    } finally {
      replyInFlightRef.current = false;
      setAnalyzingReply(false);
    }
  };

  const handleConflictChoice = (itemId: string, choice: ConflictChoice) => {
    if (!replyDiff) return;
    const next = applyConflictChoice(replyDiff, itemId, choice);
    setReplyDiff(next);
    setItems(next.items);
    setOutOfScope(next.outOfScope);
    setApiQuestions([]);
  };

  const handleCancelProcessing = () => {
    analyzeAbortRef.current?.abort();
    analyzeInFlightRef.current = false;
    setAnalyzingRequest(false);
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
    setReplyError(null);
    setReplyNotice(null);
    setSavedAt(null);
    setValidationError(null);
    setApiError(null);
    setTxtNotice(null);
    setTxtError(null);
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
    setMobileDrawerOpen(false);
  };

  const handleSelectJob = (id: string) => {
    const job = workspace.jobs.find((entry) => entry.id === id);
    if (!job) return;
    setWorkspace((prev) => ({ ...prev, activeJobId: id }));
    applyJob(job);
    setMobileDrawerOpen(false);
  };

  const handleRenameJob = (id: string, title: string) => {
    setWorkspace((prev) => {
      const next: JobWorkspace = {
        ...prev,
        jobs: prev.jobs.map((job) => (job.id === id ? { ...job, title } : job)),
        savedAt: new Date().toISOString(),
      };
      saveWorkspace(next);
      return next;
    });
  };

  const handleStatusChange = (id: string, status: JobStatus) => {
    setWorkspace((prev) => {
      const next: JobWorkspace = {
        ...prev,
        jobs: prev.jobs.map((job) => (job.id === id ? { ...job, status } : job)),
        savedAt: new Date().toISOString(),
      };
      saveWorkspace(next);
      return next;
    });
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
    setTxtNotice(null);
    setTxtError(null);
    setValidationError(null);
    setApiError(null);

    if (file.size === 0) {
      setTxtError(
        "That .txt file is empty. Paste the chat or choose another export."
      );
      return;
    }

    const lowerName = file.name.toLowerCase();
    const nonTextMime =
      file.type.length > 0 &&
      !file.type.startsWith("text/") &&
      file.type !== "application/octet-stream";
    if (nonTextMime || (!file.type && !lowerName.endsWith(".txt"))) {
      setTxtError(UI_COPY.txtBinary);
      return;
    }

    try {
      const headBytes = new Uint8Array(
        await file.slice(0, 4096).arrayBuffer()
      );
      if (isLikelyBinaryBytes(headBytes)) {
        setTxtError(UI_COPY.txtBinary);
        return;
      }

      const wasSliced = file.size > MAX_UPLOAD_TAIL_BYTES;
      const sourceBlob = wasSliced
        ? file.slice(file.size - MAX_UPLOAD_TAIL_BYTES)
        : file;
      const raw = await sourceBlob.text();
      const parsed = parseWhatsAppExport(raw);
      if (parsed.error) {
        setTxtError(parsed.error);
        return;
      }
      setOriginalText(parsed.text);
      setTxtNotice(parsed.truncated || wasSliced ? UI_COPY.txtTruncated : null);
    } catch {
      setTxtError(UI_COPY.txtFail);
    }
  };

  const handleSampleTxt = () => {
    setTxtNotice(null);
    setTxtError(null);
    setValidationError(null);
    setApiError(null);
    const parsed = parseWhatsAppExport(SAMPLE_WHATSAPP_TXT_EXPORT);
    if (parsed.error) {
      setTxtError(parsed.error);
      return;
    }
    setOriginalText(parsed.text);
    setTxtNotice(parsed.truncated ? UI_COPY.txtTruncated : null);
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
    if (txtNotice) setTxtNotice(null);
    if (txtError) setTxtError(null);
  };

  const handleReplyDraftChange = (next: string) => {
    setReplyDraft(next);
    if (replyError) setReplyError(null);
    if (replyNotice) setReplyNotice(null);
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
      <div
        className={`job-rail-backdrop${mobileDrawerOpen ? " open" : ""}`}
        onClick={() => setMobileDrawerOpen(false)}
        aria-hidden="true"
      />

      <JobBar
        jobs={workspace.jobs}
        activeJobId={workspace.activeJobId}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onSelect={handleSelectJob}
        onCreate={handleCreateJob}
        onRename={handleRenameJob}
        onStatusChange={handleStatusChange}
        onDelete={handleDeleteJob}
      />

      <div className="main-column">
        <header className="top-nav">
          <div className="top-nav-inner">
            <div
              className={`nav-brand-slot${
                sidebarCollapsed ? "" : " nav-brand-mobile-only"
              }`}
            >
              <button
                type="button"
                className="nav-btn mobile-drawer-btn"
                onClick={() => setMobileDrawerOpen(true)}
                aria-expanded={mobileDrawerOpen}
                aria-controls="mobile-job-drawer"
                aria-label="Open saved jobs"
                title="Saved jobs"
              >
                <svg
                  className="nav-icon"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="2.5" width="12" height="11" rx="2" />
                  <path d="M6 2.5v11" />
                </svg>
              </button>
              <BrandLockup />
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
              <ThemeToggle />
            </div>
          </div>
        </header>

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

              <div className="sticky-buttons" ref={actionMenusRef}>
                <div className="action-dropdown">
                  <button
                    type="button"
                    className="btn-outline-md action-dropdown-trigger"
                    aria-haspopup="menu"
                    aria-expanded={openActionMenu === "export"}
                    onClick={() =>
                      setOpenActionMenu((prev) =>
                        prev === "export" ? null : "export"
                      )
                    }
                  >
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
                      <path d="M8 2.5v7.5M5 7.5l3 3 3-3" />
                      <path d="M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
                    </svg>
                    <span>Export</span>
                    <svg
                      className={`action-chevron${
                        openActionMenu === "export" ? " open" : ""
                      }`}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m4.5 6 3.5 4 3.5-4" />
                    </svg>
                  </button>

                  {openActionMenu === "export" && (
                    <div
                      className="action-menu"
                      role="menu"
                      aria-label="Export options"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        className="action-menu-item"
                        onClick={() => {
                          setOpenActionMenu(null);
                          handleDownloadMarkdown();
                        }}
                      >
                        <span className="action-menu-main">
                          <span className="action-menu-title">
                            {UI_COPY.downloadMarkdown}
                          </span>
                          <span className="action-menu-desc">
                            Brief, verbatim quotes &amp; checklist
                          </span>
                        </span>
                        <span className="action-menu-tag">.md</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="action-menu-item"
                        onClick={() => {
                          setOpenActionMenu(null);
                          window.print();
                        }}
                      >
                        <span className="action-menu-main">
                          <span className="action-menu-title">
                            {UI_COPY.printSignOff}
                          </span>
                          <span className="action-menu-desc">
                            Client sign-off sheet (white paper)
                          </span>
                        </span>
                        <span className="action-menu-tag">PDF</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="action-dropdown">
                  <button
                    type="button"
                    className="btn-solid-md action-dropdown-trigger"
                    aria-haspopup="menu"
                    aria-expanded={openActionMenu === "copy"}
                    onClick={() =>
                      setOpenActionMenu((prev) =>
                        prev === "copy" ? null : "copy"
                      )
                    }
                  >
                    <svg
                      className={`btn-icon${copiedTarget ? " copied-check" : ""}`}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {copiedTarget ? (
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      ) : (
                        <>
                          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                          <path d="M10.5 5.5V3.8A1.3 1.3 0 0 0 9.2 2.5H3.8a1.3 1.3 0 0 0-1.3 1.3v5.4a1.3 1.3 0 0 0 1.3 1.3h1.7" />
                        </>
                      )}
                    </svg>
                    <span>{copiedTarget ? "Copied" : "Copy"}</span>
                    <svg
                      className={`action-chevron${
                        openActionMenu === "copy" ? " open" : ""
                      }`}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m4.5 6 3.5 4 3.5-4" />
                    </svg>
                  </button>

                  {openActionMenu === "copy" && (
                    <div
                      className="action-menu"
                      role="menu"
                      aria-label="Copy options"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        className="action-menu-item"
                        onClick={() => {
                          setOpenActionMenu(null);
                          handleCopy("questions");
                        }}
                      >
                        <span className="action-menu-main">
                          <span className="action-menu-title">
                            Copy for WhatsApp / Email
                          </span>
                          <span className="action-menu-desc">
                            Plain numbered follow-up questions
                          </span>
                        </span>
                        {copiedTarget === "questions" && (
                          <span className="action-menu-tag">✓</span>
                        )}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="action-menu-item"
                        onClick={() => {
                          setOpenActionMenu(null);
                          handleCopy("brief");
                        }}
                      >
                        <span className="action-menu-main">
                          <span className="action-menu-title">Copy Brief</span>
                          <span className="action-menu-desc">
                            Verified scope, quotes &amp; deliverables
                          </span>
                        </span>
                        {copiedTarget === "brief" && (
                          <span className="action-menu-tag">✓</span>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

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
              analyzing={analyzingRequest}
              validationError={validationError}
              apiError={apiError}
              hasPreviousReview={items.length > 0}
              onReturnToReview={() => setPhase("review")}
              onUploadTxt={handleUploadTxt}
              onSampleTxt={handleSampleTxt}
              txtNotice={txtNotice}
              txtError={txtError}
            />
          ) : (
            <>
              <SplitReview
                originalText={originalText}
                replyTexts={replyTexts}
                items={items}
                vagueTerms={vagueTerms}
                checklist={checklist}
                outOfScope={outOfScope}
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
                replyText={replyDraft}
                onReplyTextChange={handleReplyDraftChange}
                onAnalyzeReply={handleAnalyzeReply}
                replyError={replyError}
                replyNotice={replyNotice}
                analyzingReply={analyzingReply}
                confirmedJob={activeJob?.status === "confirmed"}
                replyDiff={replyDiff}
                onConflictChoice={handleConflictChoice}
              />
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
    </div>
  );
}
