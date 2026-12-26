"use client";

import { useEffect, useRef } from "react";
import { UI_COPY } from "@/lib/copy";
import type { JobRecord, JobStatus } from "@/lib/types";
import { JobStatusChip } from "./JobStatusChip";

interface JobBarProps {
  jobs: JobRecord[];
  activeJobId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onStatusChange: (id: string, status: JobStatus) => void;
  onDelete: (id: string) => void;
}

export function JobBar({
  jobs,
  activeJobId,
  onSelect,
  onCreate,
  onRename,
  onStatusChange,
  onDelete,
}: JobBarProps) {
  const active = jobs.find((job) => job.id === activeJobId) ?? null;
  const activeRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeRowRef.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [activeJobId, jobs.length]);

  const requestDelete = (job: JobRecord) => {
    if (window.confirm(UI_COPY.deleteJobConfirm(job.title))) {
      onDelete(job.id);
    }
  };

  return (
    <aside className="job-rail" aria-label="Saved client jobs">
      <div className="job-rail-head">
        <h2 className="job-rail-title">{UI_COPY.savedJobs}</h2>
        <button type="button" className="btn-outline-sm" onClick={onCreate}>
          {UI_COPY.newJob}
        </button>
      </div>

      {active && (
        <div className="job-rail-current">
          <div className="job-rail-field">
            <label className="job-rail-label" htmlFor="job-title-input">
              Job title
            </label>
            <input
              id="job-title-input"
              className="job-title-input"
              value={active.title}
              onChange={(event) => onRename(active.id, event.target.value)}
            />
          </div>
          <div className="job-rail-field">
            <label className="job-rail-label" htmlFor="job-status-select">
              Status
            </label>
            <select
              id="job-status-select"
              className="job-status-select"
              value={active.status}
              onChange={(event) =>
                onStatusChange(active.id, event.target.value as JobStatus)
              }
            >
              <option value="draft">Draft</option>
              <option value="awaiting">Awaiting reply</option>
              <option value="confirmed">Confirmed</option>
            </select>
          </div>
          <button
            type="button"
            className="job-delete-btn"
            onClick={() => requestDelete(active)}
          >
            {UI_COPY.deleteJob}
          </button>
        </div>
      )}

      <div className="job-rail-list">
        {jobs.length === 0 ? (
          <p className="job-bar-empty">{UI_COPY.noJobs}</p>
        ) : (
          jobs.map((job) => (
            <div
              key={job.id}
              ref={job.id === activeJobId ? activeRowRef : undefined}
              className={`job-row${job.id === activeJobId ? " active" : ""}`}
            >
              <button
                type="button"
                className="job-row-select"
                onClick={() => onSelect(job.id)}
                aria-pressed={job.id === activeJobId}
              >
                <span className="job-row-title">{job.title}</span>
                <JobStatusChip status={job.status} />
              </button>
              <button
                type="button"
                className="job-row-delete"
                aria-label={`Delete ${job.title}`}
                title={`Delete ${job.title}`}
                onClick={() => requestDelete(job)}
              >
                <svg
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
