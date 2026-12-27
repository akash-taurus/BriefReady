"use client";

import { useEffect, useRef, useState } from "react";
import { UI_COPY } from "@/lib/copy";
import { JOB_STATUS_LABELS, type JobRecord, type JobStatus } from "@/lib/types";
import { BrandLockup } from "./BrandLockup";
import { JobStatusChip } from "./JobStatusChip";

const STATUS_OPTIONS: JobStatus[] = ["draft", "awaiting", "confirmed"];

interface JobBarProps {
  jobs: JobRecord[];
  activeJobId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onStatusChange: (id: string, status: JobStatus) => void;
  onDelete: (id: string) => void;
}

export function JobBar({
  jobs,
  activeJobId,
  collapsed,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  onSelect,
  onCreate,
  onRename,
  onStatusChange,
  onDelete,
}: JobBarProps) {
  const activeRowRef = useRef<HTMLDivElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [statusMenuId, setStatusMenuId] = useState<string | null>(null);

  useEffect(() => {
    activeRowRef.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [activeJobId, jobs.length]);

  useEffect(() => {
    if (confirmDeleteId && !jobs.some((job) => job.id === confirmDeleteId)) {
      setConfirmDeleteId(null);
    }
    if (editingId && !jobs.some((job) => job.id === editingId)) {
      setEditingId(null);
    }
    if (statusMenuId && !jobs.some((job) => job.id === statusMenuId)) {
      setStatusMenuId(null);
    }
  }, [jobs, confirmDeleteId, editingId, statusMenuId]);

  useEffect(() => {
    if (editingId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (!statusMenuId) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!railRef.current || !target || !railRef.current.contains(target)) {
        setStatusMenuId(null);
        return;
      }
      const rowEl = (target as HTMLElement).closest?.("[data-status-row]");
      if (!rowEl || rowEl.getAttribute("data-status-row") !== statusMenuId) {
        setStatusMenuId(null);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    return () => window.removeEventListener("mousedown", handlePointerDown);
  }, [statusMenuId]);

  const startRename = (job: JobRecord) => {
    setConfirmDeleteId(null);
    setStatusMenuId(null);
    setEditingId(job.id);
    setDraftTitle(job.title);
  };

  const commitRename = (job: JobRecord) => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== job.title) {
      onRename(job.id, trimmed);
    }
    setEditingId(null);
  };

  const sidebarToggleIcon = (
    <svg
      viewBox="0 0 16 16"
      width="15"
      height="15"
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
  );

  const newJobIcon = (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 3.5v9M3.5 8h9" />
    </svg>
  );

  if (collapsed && !mobileOpen) {
    return (
      <aside className="job-rail collapsed" aria-label="Saved client jobs">
        <div className="job-rail-mini-head">
          <button
            type="button"
            className="job-rail-icon-btn"
            onClick={onToggleCollapse}
            aria-expanded={false}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            {sidebarToggleIcon}
          </button>
        </div>
        <div className="job-rail-mini-top">
          <button
            type="button"
            className="job-rail-icon-btn"
            onClick={onCreate}
            aria-label={UI_COPY.newJob}
            title={UI_COPY.newJob}
          >
            {newJobIcon}
          </button>
        </div>

        <div className="job-mini-divider" aria-hidden="true" />

        <div className="job-mini-list" aria-label="Saved jobs quick switch">
          {jobs.map((job, idx) => {
            const isActive = job.id === activeJobId;
            return (
              <button
                key={job.id}
                type="button"
                className={`job-mini-btn${isActive ? " active" : ""}`}
                onClick={() => onSelect(job.id)}
                aria-pressed={isActive}
                aria-label={`${job.title} (${JOB_STATUS_LABELS[job.status]})`}
                title={`${job.title} — ${JOB_STATUS_LABELS[job.status]}`}
              >
                <span className="job-mini-num">{idx + 1}</span>
                <span
                  className={`job-mini-dot job-mini-dot-${job.status}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside
      ref={railRef}
      id="mobile-job-drawer"
      className={`job-rail${mobileOpen ? " mobile-open" : ""}`}
      aria-label="Saved client jobs"
    >
      <div className="job-rail-brand-row">
        <BrandLockup />
        <button
          type="button"
          className="job-rail-icon-btn job-rail-desktop-collapse"
          onClick={onToggleCollapse}
          aria-expanded={true}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          {sidebarToggleIcon}
        </button>
        <button
          type="button"
          className="job-rail-icon-btn job-rail-mobile-close"
          onClick={onCloseMobile}
          aria-label="Close saved jobs"
          title="Close saved jobs"
        >
          <svg
            viewBox="0 0 16 16"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>

      <div className="job-rail-head">
        <h2 className="job-rail-title">{UI_COPY.savedJobs}</h2>
      </div>

      <button
        type="button"
        className="job-rail-new-btn"
        onClick={() => {
          onCreate();
          onCloseMobile?.();
        }}
      >
        {newJobIcon}
        <span>{UI_COPY.newJob}</span>
      </button>

      <div className="job-rail-list">
        {jobs.length === 0 ? (
          <p className="job-bar-empty">{UI_COPY.noJobs}</p>
        ) : (
          jobs.map((job) => {
            const isActive = job.id === activeJobId;
            const isConfirming = confirmDeleteId === job.id;
            const isEditing = editingId === job.id;
            const isStatusOpen = statusMenuId === job.id;

            return (
              <div
                key={job.id}
                ref={isActive ? activeRowRef : undefined}
                data-status-row={job.id}
                className={`job-row${isActive ? " active" : ""}`}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    if (isConfirming) {
                      event.stopPropagation();
                      setConfirmDeleteId(null);
                    } else if (isStatusOpen) {
                      event.stopPropagation();
                      setStatusMenuId(null);
                    }
                  }
                }}
              >
                <div className="job-row-top">
                  {isEditing ? (
                    <input
                      ref={renameInputRef}
                      type="text"
                      className="job-inline-title-input"
                      value={draftTitle}
                      aria-label={`Rename ${job.title}`}
                      onChange={(event) => setDraftTitle(event.target.value)}
                      onBlur={() => commitRename(job)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          commitRename(job);
                        } else if (event.key === "Escape") {
                          event.stopPropagation();
                          setEditingId(null);
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="job-row-select"
                      onClick={() => {
                        onSelect(job.id);
                        onCloseMobile?.();
                      }}
                      onDoubleClick={(event) => {
                        event.preventDefault();
                        startRename(job);
                      }}
                      aria-pressed={isActive}
                      title="Click to switch · Double-click to rename"
                    >
                      <span className="job-row-title">{job.title}</span>
                    </button>
                  )}

                  {isConfirming ? (
                    <div
                      className="job-row-confirm"
                      role="group"
                      aria-label={`Confirm delete ${job.title}`}
                    >
                      <button
                        type="button"
                        className="job-confirm-yes"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDelete(job.id);
                        }}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        className="job-confirm-no"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="job-row-actions">
                      {!isEditing && (
                        <button
                          type="button"
                          className="job-row-action-btn"
                          aria-label={`Rename ${job.title}`}
                          title="Rename job"
                          onClick={() => startRename(job)}
                        >
                          <svg
                            viewBox="0 0 16 16"
                            width="13"
                            height="13"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M11.5 2.5a1.5 1.5 0 0 1 2.1 2.1L5.8 12.4l-2.8.6.6-2.8 7.9-7.7Z" />
                          </svg>
                        </button>
                      )}
                      <button
                        type="button"
                        className="job-row-delete"
                        aria-label={`Delete ${job.title}`}
                        title={`Delete ${job.title}`}
                        onClick={() => {
                          setStatusMenuId(null);
                          setEditingId(null);
                          setConfirmDeleteId(job.id);
                        }}
                      >
                        <svg
                          viewBox="0 0 16 16"
                          width="13"
                          height="13"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M2.5 4.5h11M6 2.5h4M5.5 4.5v8a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-8" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>

                <div className="job-row-meta">
                  <button
                    type="button"
                    className="job-status-trigger"
                    aria-haspopup="menu"
                    aria-expanded={isStatusOpen}
                    aria-label={`Change status for ${job.title} (${JOB_STATUS_LABELS[job.status]})`}
                    title="Click to change status"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      setStatusMenuId((prev) => (prev === job.id ? null : job.id));
                    }}
                  >
                    <JobStatusChip status={job.status} />
                    <svg
                      className="job-status-caret"
                      viewBox="0 0 16 16"
                      width="12"
                      height="12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m4.5 6.5 3.5 3.5 3.5-3.5" />
                    </svg>
                  </button>
                  {job.items.length > 0 && (
                    <span className="job-row-progress">
                      {
                        job.items.filter((item) => item.status === "confirmed")
                          .length
                      }
                      /{job.items.length} confirmed
                    </span>
                  )}
                </div>

                {isStatusOpen && (
                  <div
                    className="job-status-menu"
                    role="menu"
                    aria-label={`Status options for ${job.title}`}
                  >
                    {STATUS_OPTIONS.map((option) => {
                      const selected = option === job.status;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          className={`job-status-option${selected ? " selected" : ""}`}
                          onClick={() => {
                            onStatusChange(job.id, option);
                            setStatusMenuId(null);
                          }}
                        >
                          <JobStatusChip status={option} />
                          {selected && (
                            <span className="job-status-check" aria-hidden="true">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
