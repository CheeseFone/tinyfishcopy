"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { queueReducer, initialState, type QueueState, type QueueAction, type Step, type Finding, type Result } from "@/lib/queue";
import { usePersistedReducer } from "@/lib/use-persisted-state";
import JobList from "@/components/JobList";
import JobDetail from "@/components/JobDetail";

const SUGGESTIONS = [
  "Find the email for the owner of Levain Bakery in New York",
  "Find contact email for Tartine Bakery San Francisco",
  "Find the email for the founder of Indie Hackers",
  "Find email for the manager of Blue Bottle Coffee Oakland",
];

// ── SSE job runner ──
async function runJob(
  jobId: string,
  query: string,
  dispatch: React.ActionDispatch<[action: QueueAction]>,
  signal: AbortSignal
) {
  dispatch({ type: "START_JOB", id: jobId });

  try {
    const response = await fetch("/api/discover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      signal,
    });

    if (!response.ok) throw new Error(`Request failed: ${response.status}`);

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response body");

    const decoder = new TextDecoder();
    let buffer = "";

    let gotTerminal = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (!data) continue;

        try {
          const event = JSON.parse(data);

          if (event.type === "step") {
            dispatch({ type: "ADD_STEP", id: jobId, step: event as Step });
          }
          if (event.type === "finding") {
            dispatch({ type: "ADD_FINDING", id: jobId, finding: event as Finding });
          }
          if (event.type === "result") {
            gotTerminal = true;
            dispatch({ type: "COMPLETE_JOB", id: jobId, result: event as Result });
          }
          if (event.type === "error") {
            gotTerminal = true;
            dispatch({ type: "ERROR_JOB", id: jobId, error: event.message });
          }
        } catch {
          // skip malformed
        }
      }
    }

    // Process any remaining data in the buffer
    if (buffer.startsWith("data: ")) {
      try {
        const event = JSON.parse(buffer.slice(6).trim());
        if (event.type === "result") {
          gotTerminal = true;
          dispatch({ type: "COMPLETE_JOB", id: jobId, result: event as Result });
        }
        if (event.type === "error") {
          gotTerminal = true;
          dispatch({ type: "ERROR_JOB", id: jobId, error: event.message });
        }
      } catch { /* ignore */ }
    }

    // If stream ended without a result/error event, mark as error
    if (!gotTerminal) {
      dispatch({ type: "ERROR_JOB", id: jobId, error: "Stream ended unexpectedly without results" });
    }
  } catch (err) {
    if (err instanceof Error && err.name !== "AbortError") {
      dispatch({ type: "ERROR_JOB", id: jobId, error: err.message });
    }
  }
}

export default function Home() {
  const [state, dispatch] = usePersistedReducer<QueueState, QueueAction>(
    "queue",
    queueReducer,
    initialState,
    // On reload, mark any "running" jobs as errored since the SSE connection is gone
    (s) => ({
      ...s,
      jobs: s.jobs.map((j) =>
        j.status === "running" ? { ...j, status: "error" as const, error: "Interrupted — page was navigated away" } : j
      ),
    })
  );
  const [singleInput, setSingleInput] = useState("");
  const [batchInput, setBatchInput] = useState("");
  const [isBatchMode, setIsBatchMode] = useState(false);
  const abortControllers = useRef<Map<string, AbortController>>(new Map());
  const processingRef = useRef<Set<string>>(new Set());

  const selectedJob = state.jobs.find((j) => j.id === state.selectedJobId) ?? null;
  const hasJobs = state.jobs.length > 0;

  // ── Queue processor — auto-starts next pending job ──
  useEffect(() => {
    const running = state.jobs.filter((j) => j.status === "running").length;
    if (running >= 1) return; // max 1 concurrent

    const next = state.jobs.find((j) => j.status === "pending" && !processingRef.current.has(j.id));
    if (!next) return;

    processingRef.current.add(next.id);
    const ac = new AbortController();
    abortControllers.current.set(next.id, ac);

    runJob(next.id, next.query, dispatch, ac.signal).finally(() => {
      processingRef.current.delete(next.id);
      abortControllers.current.delete(next.id);
    });
  }, [state.jobs]);

  const addQueries = useCallback((queries: string[]) => {
    const cleaned = queries.map((q) => q.trim()).filter(Boolean);
    if (cleaned.length === 0) return;
    dispatch({ type: "ADD_JOBS", queries: cleaned });
  }, []);

  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleInput.trim()) return;
    addQueries([singleInput.trim()]);
    setSingleInput("");
  };

  const handleBatchSubmit = () => {
    const queries = batchInput.split("\n").map((q) => q.trim()).filter(Boolean);
    if (queries.length === 0) return;
    addQueries(queries);
    setBatchInput("");
    setIsBatchMode(false);
  };

  const handleSuggestion = (s: string) => {
    addQueries([s]);
  };

  const handleStop = (jobId: string) => {
    abortControllers.current.get(jobId)?.abort();
    dispatch({ type: "ERROR_JOB", id: jobId, error: "Stopped by user" });
  };

  // ── Welcome screen ──
  if (!hasJobs) {
    return (
      <div className="flex flex-col h-[calc(100vh-48px)]">
        <div className="flex-1 flex flex-col items-center justify-center px-6 animate-fade-in">
          <div className="text-center max-w-2xl">
            <h1 className="text-4xl font-bold mb-3">
              <span className="bg-gradient-to-r from-white to-[var(--accent)] bg-clip-text text-transparent">
                Find Any Email
              </span>
            </h1>
            <p className="text-[var(--text-secondary)] text-lg mb-2">
              AI-powered email discovery that goes where databases can&apos;t.
            </p>
            <p className="text-[var(--text-muted)] text-sm mb-8">
              Powered by TinyFish Web Agent — navigates real websites, reads dynamic pages, and chains multi-step strategies to find the right contact.
            </p>

            {!isBatchMode ? (
              <>
                <form onSubmit={handleSingleSubmit} className="mb-4">
                  <div
                    className="flex items-center rounded-xl border px-4 py-3 gap-3 max-w-xl mx-auto"
                    style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.3-4.3" />
                    </svg>
                    <input
                      type="text"
                      value={singleInput}
                      onChange={(e) => setSingleInput(e.target.value)}
                      placeholder={`e.g. "Find the email for the owner of Joe's Pizza in Brooklyn"`}
                      className="flex-1 bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                    <button
                      type="submit"
                      disabled={!singleInput.trim()}
                      className="px-4 py-1.5 rounded-lg text-sm font-medium text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110"
                      style={{ background: "var(--accent)" }}
                    >
                      Discover
                    </button>
                  </div>
                </form>

                <button
                  onClick={() => setIsBatchMode(true)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors mb-8"
                >
                  Or add multiple searches at once →
                </button>

                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => handleSuggestion(s)}
                      className="px-3 py-2 rounded-lg text-xs text-left transition-all hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="max-w-xl mx-auto">
                <div className="rounded-xl border p-4" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-[var(--text-primary)]">Batch Search</span>
                    <button
                      onClick={() => setIsBatchMode(false)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Single search
                    </button>
                  </div>
                  <textarea
                    value={batchInput}
                    onChange={(e) => setBatchInput(e.target.value)}
                    placeholder={"Paste one search per line:\nFind email for the owner of Levain Bakery NYC\nFind contact for Tartine Bakery SF\nFind the founder of Indie Hackers email"}
                    rows={6}
                    className="w-full bg-transparent outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none font-mono"
                    style={{ lineHeight: "1.8" }}
                  />
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xs text-[var(--text-muted)]">
                      {batchInput.split("\n").filter((l) => l.trim()).length} searches
                    </span>
                    <button
                      onClick={handleBatchSubmit}
                      disabled={!batchInput.trim()}
                      className="px-4 py-1.5 rounded-lg text-sm font-medium text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110"
                      style={{ background: "var(--accent)" }}
                    >
                      Add to Queue & Start
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Queue view ──
  return (
    <div className="flex flex-col h-[calc(100vh-48px)]">
      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar: job queue */}
        <div className="w-[280px] flex-shrink-0 flex flex-col border-r" style={{ borderColor: "var(--border)", background: "var(--bg-primary)" }}>
          {/* Add more input */}
          <div className="p-3 border-b" style={{ borderColor: "var(--border)" }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!singleInput.trim()) return;
                addQueries([singleInput.trim()]);
                setSingleInput("");
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={singleInput}
                onChange={(e) => setSingleInput(e.target.value)}
                placeholder="Add a search..."
                className="flex-1 bg-transparent outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="submit"
                disabled={!singleInput.trim()}
                className="px-2 py-1 rounded text-[10px] font-medium text-white disabled:opacity-40"
                style={{ background: "var(--accent)" }}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setIsBatchMode(!isBatchMode)}
                className="px-2 py-1 rounded text-[10px] font-medium transition-colors"
                style={{
                  background: isBatchMode ? "var(--accent)" : "var(--bg-elevated)",
                  color: isBatchMode ? "white" : "var(--text-muted)",
                }}
                title="Batch add"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </form>

            {/* Inline batch input */}
            {isBatchMode && (
              <div className="mt-2 animate-fade-in">
                <textarea
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  placeholder="One search per line..."
                  rows={4}
                  className="w-full bg-transparent outline-none text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none font-mono rounded p-2 border"
                  style={{ borderColor: "var(--border)", background: "var(--bg-elevated)", lineHeight: "1.6" }}
                />
                <button
                  onClick={() => {
                    handleBatchSubmit();
                    setIsBatchMode(false);
                  }}
                  disabled={!batchInput.trim()}
                  className="mt-1 w-full px-2 py-1 rounded text-[10px] font-medium text-white disabled:opacity-40"
                  style={{ background: "var(--accent)" }}
                >
                  Add {batchInput.split("\n").filter((l) => l.trim()).length} to queue
                </button>
              </div>
            )}
          </div>

          <JobList
            jobs={state.jobs}
            selectedId={state.selectedJobId}
            onSelect={(id) => dispatch({ type: "SELECT_JOB", id })}
            onRemove={(id) => dispatch({ type: "REMOVE_JOB", id })}
            onClearCompleted={() => dispatch({ type: "CLEAR_COMPLETED" })}
          />
        </div>

        {/* Right: selected job detail */}
        {selectedJob ? (
          <JobDetail
            job={selectedJob}
            onStop={selectedJob.status === "running" ? () => handleStop(selectedJob.id) : undefined}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-[var(--text-muted)] text-sm">
            Select a search to view details
          </div>
        )}
      </div>
    </div>
  );
}
