"use client";

import { useEffect, useRef } from "react";
import type { QueueJob } from "@/lib/queue";

function confidenceColor(c: number) {
  if (c >= 0.8) return "var(--success)";
  if (c >= 0.6) return "var(--warning)";
  return "var(--error)";
}

export default function JobDetail({ job, onStop }: { job: QueueJob; onStop?: () => void }) {
  const stepsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    stepsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [job.steps.length, job.findings.length]);

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
      {/* Left: Reasoning Chain */}
      <div className="flex-1 flex flex-col overflow-hidden border-r" style={{ borderColor: "var(--border)" }}>
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--border)", background: "var(--bg-secondary)" }}>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-[var(--text-primary)] truncate">{job.query}</div>
          </div>
          {job.status === "running" && onStop && (
            <button
              onClick={onStop}
              className="ml-3 px-3 py-1 rounded text-xs font-medium text-white flex-shrink-0"
              style={{ background: "var(--error)" }}
            >
              Stop
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {job.steps.map((s, i) => (
            <div key={i} className="animate-fade-in" style={{ animationDelay: `${i * 50}ms` }}>
              <div className="flex items-start gap-3">
                <div className="mt-1 flex-shrink-0">
                  {s.status === "running" && (
                    <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }} />
                  )}
                  {s.status === "complete" && (
                    <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "var(--success)" }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><path d="M20 6L9 17l-5-5" /></svg>
                    </div>
                  )}
                  {s.status === "error" && (
                    <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "var(--error)" }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-[var(--text-primary)]">{s.title}</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">{s.description}</div>
                  {s.data != null && (
                    <pre className="mt-2 text-xs p-2 rounded overflow-x-auto font-mono" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                      {JSON.stringify(s.data, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          ))}

          {job.status === "running" && job.steps.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] pl-8">
              <span className="animate-pulse-dot">●</span>
              <span className="animate-pulse-dot" style={{ animationDelay: "0.3s" }}>●</span>
              <span className="animate-pulse-dot" style={{ animationDelay: "0.6s" }}>●</span>
              <span className="ml-1">Agent is working...</span>
            </div>
          )}

          {job.status === "pending" && (
            <div className="flex items-center justify-center py-12 text-[var(--text-muted)] text-sm">
              Waiting in queue...
            </div>
          )}

          <div ref={stepsEndRef} />
        </div>
      </div>

      {/* Right: Findings Panel */}
      <div className="w-full md:w-[380px] flex flex-col overflow-hidden" style={{ background: "var(--bg-secondary)" }}>
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
          <h2 className="text-sm font-semibold">
            Discovered Contacts
            {job.findings.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded text-xs" style={{ background: "var(--accent)", color: "white" }}>
                {job.findings.length}
              </span>
            )}
          </h2>
          {job.result && (
            <span className="text-xs text-[var(--text-muted)]">
              {job.result.totalSteps} steps
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {job.findings.length === 0 && !job.result && !job.error && (
            <div className="text-center py-12 text-[var(--text-muted)] text-sm">
              {job.status === "running" ? (
                <div>
                  <div className="shimmer w-full h-16 rounded-lg mb-3" />
                  <div className="shimmer w-full h-16 rounded-lg mb-3" />
                  <p className="mt-4">Searching for contacts...</p>
                </div>
              ) : job.status === "pending" ? (
                "Waiting to start..."
              ) : (
                "No contacts found yet"
              )}
            </div>
          )}

          {job.findings.map((f, i) => (
            <div
              key={i}
              className="p-3 rounded-lg border animate-fade-in"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border)", animationDelay: `${i * 100}ms` }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-mono font-medium text-[var(--accent)] truncate">{f.email}</div>
                  {f.name && (
                    <div className="text-xs text-[var(--text-primary)] mt-1">
                      {f.name}
                      {f.title && <span className="text-[var(--text-muted)]"> · {f.title}</span>}
                    </div>
                  )}
                </div>
                <div
                  className="text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: `${confidenceColor(f.confidence)}20`, color: confidenceColor(f.confidence) }}
                >
                  {Math.round(f.confidence * 100)}%
                </div>
              </div>
              <div className="mt-2 text-xs text-[var(--text-muted)]">{f.context}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)] truncate font-mono">{f.source}</div>
            </div>
          ))}

          {job.findings.length === 0 && job.result && (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <div className="text-3xl mb-3">🔍</div>
              <p className="text-sm">No emails found for this query.</p>
              <p className="text-xs mt-1">Try being more specific.</p>
            </div>
          )}

          {job.error && (
            <div className="p-3 rounded-lg border" style={{ background: "var(--error)10", borderColor: "var(--error)" }}>
              <div className="text-sm text-[var(--error)] font-medium">Error</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">{job.error}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
