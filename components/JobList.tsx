"use client";

import type { QueueJob } from "@/lib/queue";

const STATUS_CONFIG: Record<string, { color: string; label: string }> = {
  pending: { color: "var(--text-muted)", label: "Queued" },
  running: { color: "var(--accent)", label: "Running" },
  complete: { color: "var(--success)", label: "Done" },
  error: { color: "var(--error)", label: "Failed" },
};

export default function JobList({
  jobs,
  selectedId,
  onSelect,
  onRemove,
  onClearCompleted,
}: {
  jobs: QueueJob[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClearCompleted: () => void;
}) {
  const completed = jobs.filter((j) => j.status === "complete").length;
  const running = jobs.filter((j) => j.status === "running").length;
  const total = jobs.length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
        <div className="text-xs text-[var(--text-muted)]">
          {running > 0 && <span className="text-[var(--accent)]">Running {running}</span>}
          {running > 0 && completed > 0 && " · "}
          {completed > 0 && <span className="text-[var(--success)]">{completed}/{total} done</span>}
          {running === 0 && completed === 0 && `${total} queued`}
        </div>
        {completed > 0 && (
          <button
            onClick={onClearCompleted}
            className="text-[10px] text-[var(--text-muted)] hover:text-[var(--error)] transition-colors"
          >
            Clear done
          </button>
        )}
      </div>

      {/* Job list */}
      <div className="flex-1 overflow-y-auto">
        {jobs.map((job) => {
          const cfg = STATUS_CONFIG[job.status];
          const isSelected = job.id === selectedId;
          return (
            <div
              key={job.id}
              onClick={() => onSelect(job.id)}
              className="px-3 py-2.5 border-b cursor-pointer transition-all group"
              style={{
                borderColor: "var(--border)",
                background: isSelected ? "var(--bg-elevated)" : "transparent",
                borderLeft: isSelected ? `2px solid var(--accent)` : "2px solid transparent",
              }}
            >
              <div className="flex items-center gap-2">
                {/* Status dot */}
                <div
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${job.status === "running" ? "animate-pulse" : ""}`}
                  style={{ background: cfg.color }}
                />
                {/* Query text */}
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-[var(--text-primary)] truncate leading-tight">
                    {job.query}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px]" style={{ color: cfg.color }}>{cfg.label}</span>
                    {job.findings.length > 0 && (
                      <span className="text-[10px] text-[var(--text-muted)]">
                        · {job.findings.length} email{job.findings.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>
                {/* Remove button */}
                {job.status !== "running" && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onRemove(job.id); }}
                    className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--error)] transition-all flex-shrink-0"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
