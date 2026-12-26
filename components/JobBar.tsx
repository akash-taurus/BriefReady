"use client";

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
}

export function JobBar({
  jobs,
  activeJobId,
  onSelect,
  onCreate,
  onRename,
  onStatusChange,
}: JobBarProps) {
  const active = jobs.find((job) => job.id === activeJobId) ?? null;

  return (
    <section className="job-bar" aria-label="Saved client jobs">
      <div className="job-bar-list">
        {jobs.length === 0 ? (
          <p className="job-bar-empty">{UI_COPY.noJobs}</p>
        ) : (
          jobs.map((job) => (
            <button
              key={job.id}
              type="button"
              className={`job-pill${job.id === activeJobId ? " active" : ""}`}
              onClick={() => onSelect(job.id)}
              aria-pressed={job.id === activeJobId}
            >
              <span className="job-pill-title">{job.title}</span>
              <JobStatusChip status={job.status} />
            </button>
          ))
        )}
      </div>

      <div className="job-bar-actions">
        {active && (
          <>
            <label className="sr-only" htmlFor="job-title-input">
              Job title
            </label>
            <input
              id="job-title-input"
              className="job-title-input"
              value={active.title}
              onChange={(event) => onRename(active.id, event.target.value)}
            />
            <label className="sr-only" htmlFor="job-status-select">
              Job status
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
          </>
        )}
        <button type="button" className="btn-outline-sm" onClick={onCreate}>
          {UI_COPY.newJob}
        </button>
      </div>
    </section>
  );
}
