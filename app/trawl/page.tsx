"use client";

import { useState, useRef, useCallback, useEffect } from "react";

// ── Types ──

interface Contact {
  name: string;
  email: string | null;
  role: string;
  org: string;
  confidence: number;
  source: string;
  emailGenerated?: boolean;
}

interface Criteria {
  target_role: string;
  organization: string;
  region: string;
  quantity: number;
  org_type: string;
}

interface Phase {
  phase: number;
  title: string;
  description: string;
  status: "running" | "complete" | "error";
}

interface Session {
  id: string;
  url: string;
  name: string;
  status: "running" | "complete" | "error";
  contactCount?: number;
}

interface Pattern {
  domain: string;
  format: string;
  samples: number;
  confidence: number;
}

interface Stats {
  total_found: number;
  with_email: number;
  pattern_generated: number;
  total_sessions: number;
}

type SortColumn = "name" | "email" | "role" | "org" | "confidence" | "source";
type SortDirection = "asc" | "desc";

// ── Helpers ──

function confidenceColor(c: number): string {
  if (c >= 0.8) return "var(--success)";
  if (c >= 0.5) return "var(--warning)";
  return "var(--error)";
}

function confidenceLabel(c: number): string {
  if (c >= 0.8) return "High";
  if (c >= 0.5) return "Medium";
  return "Low";
}

function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportCSV(contacts: Contact[]) {
  const headers = ["Name", "Email", "Role", "Organization", "Confidence", "Source", "Email Generated"];
  const rows = contacts.map((c) => [
    c.name,
    c.email ?? "",
    c.role,
    c.org,
    `${Math.round(c.confidence * 100)}%`,
    c.source,
    c.emailGenerated ? "Yes" : "No",
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  downloadFile(csv, `trawl-contacts-${Date.now()}.csv`, "text/csv");
}

function exportJSON(contacts: Contact[]) {
  downloadFile(JSON.stringify(contacts, null, 2), `trawl-contacts-${Date.now()}.json`, "application/json");
}

// ── Component ──

interface PersistedTrawl {
  query: string;
  criteria: Criteria | null;
  phases: Phase[];
  sessionsArr: [string, Session][];
  contacts: Contact[];
  pattern: Pattern | null;
  stats: Stats | null;
  strategy: string[] | null;
  error: string | null;
}

const EMPTY_TRAWL: PersistedTrawl = {
  query: "",
  criteria: null,
  phases: [],
  sessionsArr: [],
  contacts: [],
  pattern: null,
  stats: null,
  strategy: null,
  error: null,
};

function loadTrawl(): PersistedTrawl {
  if (typeof window === "undefined") return EMPTY_TRAWL;
  try {
    const raw = localStorage.getItem("leadfish:trawl");
    if (raw) return JSON.parse(raw) as PersistedTrawl;
  } catch {}
  return EMPTY_TRAWL;
}

function saveTrawl(data: PersistedTrawl) {
  try { localStorage.setItem("leadfish:trawl", JSON.stringify(data)); } catch {}
}

export default function TrawlPage() {
  // All state starts empty (matches server). Hydrated in useEffect below.
  const [query, setQuery] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [criteria, setCriteria] = useState<Criteria | null>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [sessions, setSessions] = useState<Map<string, Session>>(new Map());
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn>("confidence");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [strategy, setStrategy] = useState<string[] | null>(null);
  const [mounted, setMounted] = useState(false);

  // Hydrate from localStorage after mount (one-time)
  useEffect(() => {
    const saved = loadTrawl();
    if (saved.query) setQuery(saved.query);
    if (saved.criteria) setCriteria(saved.criteria);
    if (saved.phases.length) setPhases(saved.phases);
    if (saved.sessionsArr.length) setSessions(new Map(saved.sessionsArr));
    if (saved.contacts.length) setContacts(saved.contacts);
    if (saved.pattern) setPattern(saved.pattern);
    if (saved.stats) setStats(saved.stats);
    if (saved.strategy) setStrategy(saved.strategy);
    if (saved.error) setError(saved.error);
    setMounted(true);
  }, []);

  // Persist state changes (after mount, debounced)
  const persistTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!mounted) return;
    clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      saveTrawl({
        query,
        criteria,
        phases: phases.map((p) => p.status === "running" ? { ...p, status: "complete" as const } : p),
        sessionsArr: [...sessions.entries()],
        contacts,
        pattern,
        stats,
        strategy,
        error,
      });
    }, 300);
  }, [mounted, query, criteria, phases, sessions, contacts, pattern, stats, strategy, error]);

  const abortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to results when first contact arrives
  const hasScrolledRef = useRef(false);
  useEffect(() => {
    if (contacts.length > 0 && !hasScrolledRef.current) {
      hasScrolledRef.current = true;
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [contacts.length]);

  const resetState = useCallback(() => {
    setCriteria(null);
    setPhases([]);
    setSessions(new Map());
    setContacts([]);
    setPattern(null);
    setStats(null);
    setError(null);
    setStrategy(null);
    hasScrolledRef.current = false;
  }, []);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setIsRunning(false);
  }, []);

  const handleStart = useCallback(async () => {
    if (!query.trim() || isRunning) return;

    resetState();
    setIsRunning(true);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const response = await fetch("/api/trawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
        signal: ac.signal,
      });

      if (!response.ok) throw new Error(`Request failed: ${response.status}`);

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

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

            switch (event.type) {
              case "parsed":
                setCriteria(event.criteria);
                break;

              case "plan":
                setStrategy(event.strategy);
                break;

              case "phase":
                setPhases((prev) => {
                  const idx = prev.findIndex((p) => p.phase === event.phase);
                  const updated: Phase = {
                    phase: event.phase,
                    title: event.title,
                    description: event.description,
                    status: event.status,
                  };
                  if (idx >= 0) {
                    const next = [...prev];
                    next[idx] = updated;
                    return next;
                  }
                  return [...prev, updated];
                });
                break;

              case "targets":
                // Initialize sessions from targets list
                setSessions((prev) => {
                  const next = new Map(prev);
                  for (const t of event.targets) {
                    const id = t.url;
                    if (!next.has(id)) {
                      next.set(id, { id, url: t.url, name: t.name, status: "running" });
                    }
                  }
                  return next;
                });
                break;

              case "session":
                setSessions((prev) => {
                  const next = new Map(prev);
                  next.set(event.id, {
                    id: event.id,
                    url: event.url,
                    name: event.name,
                    status: event.status,
                    contactCount: event.contactCount,
                  });
                  return next;
                });
                break;

              case "contact":
                setContacts((prev) => [...prev, {
                  name: event.name,
                  email: event.email,
                  role: event.role,
                  org: event.org,
                  confidence: event.confidence,
                  source: event.source,
                  emailGenerated: event.emailGenerated,
                }]);
                break;

              case "pattern":
                setPattern({
                  domain: event.domain,
                  format: event.format,
                  samples: event.samples,
                  confidence: event.confidence,
                });
                break;

              case "result":
                setContacts(event.contacts);
                setStats(event.stats);
                break;

              case "error":
                setError(event.message);
                break;
            }
          } catch {
            // skip malformed SSE lines
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  }, [query, isRunning, resetState]);

  // ── Sorting ──

  const handleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(col);
      setSortDirection(col === "confidence" ? "desc" : "asc");
    }
  };

  const sortedContacts = [...contacts].sort((a, b) => {
    const dir = sortDirection === "asc" ? 1 : -1;
    const av = a[sortColumn];
    const bv = b[sortColumn];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });

  const sessionsArray = Array.from(sessions.values());
  const hasResults = contacts.length > 0;
  const hasStarted = criteria !== null || phases.length > 0 || isRunning;

  return (
    <div className="flex flex-col h-[calc(100vh-48px)] overflow-y-auto" style={{ background: "var(--bg-primary)" }}>
      <div className="max-w-7xl w-full mx-auto px-6 py-6 flex flex-col gap-6">

        {/* ── Section 1: Input Area ── */}
        <section className="animate-fade-in">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--accent)" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 20h20" />
                <path d="M6 16l-2 4" />
                <path d="M18 16l2 4" />
                <path d="M6 16a8 8 0 0 1 12 0" />
                <path d="M9 12a5 5 0 0 1 6 0" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-[var(--text-primary)]">Trawl</h1>
              <p className="text-xs text-[var(--text-muted)]">Bulk contact discovery across organizations</p>
            </div>
          </div>

          <div className="flex items-stretch gap-3">
            <div
              className="flex-1 flex items-center rounded-xl border px-4 py-3 gap-3 transition-colors focus-within:border-[var(--accent)]"
              style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleStart();
                  }
                }}
                placeholder='e.g. "Find 100 math teachers at TDSB" or "Find 50 dentists in downtown Toronto"'
                disabled={isRunning}
                className="flex-1 bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-50"
              />
            </div>
            {isRunning ? (
              <button
                onClick={handleStop}
                className="px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:brightness-110 flex items-center gap-2 flex-shrink-0"
                style={{ background: "var(--error)" }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="6" width="12" height="12" rx="1" />
                </svg>
                Stop
              </button>
            ) : (
              <button
                onClick={handleStart}
                disabled={!mounted || !query.trim()}
                suppressHydrationWarning
                className="px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 flex-shrink-0"
                style={{ background: "var(--accent)" }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 20h20" />
                  <path d="M6 16a8 8 0 0 1 12 0" />
                </svg>
                Start Trawl
              </button>
            )}
          </div>

          {/* Parsed Criteria Confirmation */}
          {criteria && (
            <div
              className="mt-4 rounded-xl border p-4 animate-fade-in"
              style={{ background: "var(--bg-secondary)", borderColor: "var(--accent)" }}
            >
              <div className="flex items-center gap-2 mb-3">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                <span className="text-sm font-medium text-[var(--accent)]">Query Parsed</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <CriteriaField label="Target Role" value={criteria.target_role} />
                <CriteriaField label="Organization" value={criteria.organization} />
                <CriteriaField label="Region" value={criteria.region} />
                <CriteriaField label="Quantity" value={String(criteria.quantity)} />
                <CriteriaField label="Org Type" value={criteria.org_type} />
              </div>
            </div>
          )}
        </section>

        {/* ── Section 2: Pipeline View ── */}
        {hasStarted && (
          <section className="animate-fade-in">
            {/* Strategy Plan */}
            {strategy && strategy.length > 0 && (
              <div
                className="rounded-xl border p-4 mb-4"
                style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
              >
                <div className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2">Strategy</div>
                <div className="flex flex-wrap gap-2">
                  {strategy.map((step, i) => (
                    <span
                      key={i}
                      className="text-xs px-3 py-1.5 rounded-lg font-medium"
                      style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}
                    >
                      <span className="text-[var(--accent)] mr-1.5">{i + 1}.</span>
                      {step}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Phase Indicators */}
            {phases.length > 0 && (
              <div className="flex flex-wrap gap-3 mb-4">
                {phases.map((p) => (
                  <PhaseBar key={p.phase} phase={p} />
                ))}
              </div>
            )}

            {/* Pattern Cracking Callout */}
            {pattern && (
              <div
                className="rounded-xl border p-4 mb-4 animate-fade-in"
                style={{
                  background: "linear-gradient(135deg, rgba(99,102,241,0.08), rgba(16,185,129,0.08))",
                  borderColor: "var(--accent)",
                }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span className="text-sm font-semibold text-[var(--accent)]">Email Pattern Cracked</span>
                  <span
                    className="text-xs px-2 py-0.5 rounded-full font-medium ml-auto"
                    style={{ background: `${confidenceColor(pattern.confidence)}20`, color: confidenceColor(pattern.confidence) }}
                  >
                    {Math.round(pattern.confidence * 100)}% confidence
                  </span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div>
                    <span className="text-[var(--text-muted)]">Domain: </span>
                    <span className="font-mono text-[var(--text-primary)]">{pattern.domain}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Format: </span>
                    <span className="font-mono text-[var(--success)]">{pattern.format}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Verified from: </span>
                    <span className="text-[var(--text-primary)]">{pattern.samples} samples</span>
                  </div>
                </div>
              </div>
            )}

            {/* Sessions Grid */}
            {sessionsArray.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
                    Active Sessions
                    <span className="ml-2 text-[var(--text-primary)]">{sessionsArray.length}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full animate-pulse-dot" style={{ background: "var(--accent)" }} />
                      Running {sessionsArray.filter((s) => s.status === "running").length}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: "var(--success)" }} />
                      Done {sessionsArray.filter((s) => s.status === "complete").length}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: "var(--error)" }} />
                      Error {sessionsArray.filter((s) => s.status === "error").length}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {sessionsArray.map((s) => (
                    <SessionCard key={s.id} session={s} />
                  ))}
                </div>
              </div>
            )}

            {/* Running indicator when no sessions yet */}
            {isRunning && sessionsArray.length === 0 && phases.length === 0 && (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
                  <div
                    className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin"
                    style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
                  />
                  Initializing trawl...
                </div>
              </div>
            )}
          </section>
        )}

        {/* ── Error Display ── */}
        {error && (
          <div
            className="rounded-xl border p-4 animate-fade-in"
            style={{ background: "rgba(239,68,68,0.08)", borderColor: "var(--error)" }}
          >
            <div className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--error)" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M15 9l-6 6M9 9l6 6" />
              </svg>
              <span className="text-sm font-medium text-[var(--error)]">Error</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-1">{error}</p>
          </div>
        )}

        {/* ── Section 3: Export Bar ── */}
        {hasResults && (
          <section className="animate-fade-in" ref={resultsRef}>
            <div
              className="rounded-xl border p-4 flex items-center justify-between"
              style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
            >
              <div className="flex items-center gap-4">
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Found{" "}
                  <span className="text-[var(--accent)]">{contacts.length}</span>{" "}
                  contacts
                </div>
                {stats && (
                  <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span>{stats.with_email} with email</span>
                    <span className="text-[var(--border)]">|</span>
                    <span>{stats.pattern_generated} pattern-generated</span>
                    <span className="text-[var(--border)]">|</span>
                    <span>{stats.total_sessions} sessions</span>
                  </div>
                )}
                {isRunning && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="animate-pulse-dot">●</span>
                    <span className="animate-pulse-dot" style={{ animationDelay: "0.3s" }}>●</span>
                    <span className="animate-pulse-dot" style={{ animationDelay: "0.6s" }}>●</span>
                    <span className="ml-1">Still searching...</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportCSV(contacts)}
                  className="px-4 py-2 rounded-lg text-xs font-medium transition-all hover:brightness-110"
                  style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
                >
                  <span className="flex items-center gap-1.5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Export CSV
                  </span>
                </button>
                <button
                  onClick={() => exportJSON(contacts)}
                  className="px-4 py-2 rounded-lg text-xs font-medium transition-all hover:brightness-110"
                  style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
                >
                  <span className="flex items-center gap-1.5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Export JSON
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ── Section 4: Results Table ── */}
        {hasResults && (
          <section className="animate-fade-in pb-6">
            <div
              className="rounded-xl border overflow-hidden"
              style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
                  <thead>
                    <tr>
                      <SortableHeader column="name" label="Name" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                      <SortableHeader column="email" label="Email" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                      <SortableHeader column="role" label="Role / Title" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                      <SortableHeader column="org" label="Organization" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                      <SortableHeader column="confidence" label="Confidence" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                      <SortableHeader column="source" label="Source" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                    </tr>
                  </thead>
                  <tbody>
                    {sortedContacts.map((c, i) => (
                      <tr
                        key={`${c.email ?? c.name}-${i}`}
                        className="transition-colors hover:bg-[var(--bg-elevated)] animate-fade-in"
                        style={{ animationDelay: `${Math.min(i * 20, 500)}ms` }}
                      >
                        <td className="px-4 py-3 border-b text-[var(--text-primary)] font-medium" style={{ borderColor: "var(--border)" }}>
                          {c.name}
                        </td>
                        <td className="px-4 py-3 border-b font-mono text-xs" style={{ borderColor: "var(--border)" }}>
                          {c.email ? (
                            <span className="flex items-center gap-1.5">
                              <span className="text-[var(--accent)]">{c.email}</span>
                              {c.emailGenerated && (
                                <span
                                  className="text-[9px] px-1.5 py-0.5 rounded font-medium uppercase"
                                  style={{ background: "rgba(245,158,11,0.15)", color: "var(--warning)" }}
                                >
                                  generated
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3 border-b text-[var(--text-secondary)]" style={{ borderColor: "var(--border)" }}>
                          {c.role}
                        </td>
                        <td className="px-4 py-3 border-b text-[var(--text-secondary)]" style={{ borderColor: "var(--border)" }}>
                          {c.org}
                        </td>
                        <td className="px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
                          <span
                            className="text-xs font-semibold px-2.5 py-1 rounded-full"
                            style={{
                              background: `${confidenceColor(c.confidence)}15`,
                              color: confidenceColor(c.confidence),
                            }}
                          >
                            {confidenceLabel(c.confidence)} {Math.round(c.confidence * 100)}%
                          </span>
                        </td>
                        <td className="px-4 py-3 border-b text-xs font-mono text-[var(--text-muted)] max-w-[200px] truncate" style={{ borderColor: "var(--border)" }}>
                          {c.source}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Loading shimmer rows while running */}
              {isRunning && (
                <div className="px-4 py-3 space-y-2">
                  <div className="shimmer w-full h-10 rounded" />
                  <div className="shimmer w-full h-10 rounded" />
                  <div className="shimmer w-3/4 h-10 rounded" />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Empty state when finished with no results */}
        {!isRunning && hasStarted && !hasResults && !error && (
          <div className="flex flex-col items-center justify-center py-16 text-[var(--text-muted)]">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mb-4 opacity-40">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <p className="text-sm">No contacts found. Try a different query.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ──

function CriteriaField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg p-3" style={{ background: "var(--bg-elevated)" }}>
      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">{label}</div>
      <div className="text-sm font-medium text-[var(--text-primary)] truncate">{value || "--"}</div>
    </div>
  );
}

function PhaseBar({ phase }: { phase: Phase }) {
  const bgMap = {
    running: "var(--accent)",
    complete: "var(--success)",
    error: "var(--error)",
  };

  return (
    <div
      className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-medium animate-fade-in flex-1 min-w-[180px]"
      style={{
        background: `${bgMap[phase.status]}12`,
        border: `1px solid ${bgMap[phase.status]}40`,
      }}
    >
      {phase.status === "running" && (
        <div
          className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin flex-shrink-0"
          style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
        />
      )}
      {phase.status === "complete" && (
        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--success)" }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
      )}
      {phase.status === "error" && (
        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--error)" }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </div>
      )}
      <div className="min-w-0">
        <div className="text-xs truncate" style={{ color: bgMap[phase.status] }}>
          Phase {phase.phase}: {phase.title}
        </div>
        <div className="text-[10px] text-[var(--text-muted)] truncate">{phase.description}</div>
      </div>
    </div>
  );
}

function SessionCard({ session }: { session: Session }) {
  const hostname = hostnameFromUrl(session.url);

  return (
    <div
      className="rounded-lg p-2.5 border transition-all animate-fade-in"
      style={{
        background: "var(--bg-elevated)",
        borderColor: session.status === "running"
          ? "var(--accent)"
          : session.status === "error"
            ? "var(--error)"
            : "var(--border)",
      }}
    >
      <div className="flex items-center gap-2 mb-1">
        {session.status === "running" && (
          <span className="w-2 h-2 rounded-full animate-pulse-dot flex-shrink-0" style={{ background: "var(--accent)" }} />
        )}
        {session.status === "complete" && (
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "var(--success)" }} />
        )}
        {session.status === "error" && (
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "var(--error)" }} />
        )}
        <span className="text-[11px] font-mono text-[var(--text-secondary)] truncate">{hostname}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[80%]">{session.name}</span>
        {session.contactCount != null && session.contactCount > 0 && (
          <span className="text-[10px] font-semibold text-[var(--success)]">{session.contactCount}</span>
        )}
      </div>
    </div>
  );
}

function SortableHeader({
  column,
  label,
  sortColumn,
  sortDirection,
  onSort,
}: {
  column: SortColumn;
  label: string;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
  onSort: (col: SortColumn) => void;
}) {
  const isActive = sortColumn === column;

  return (
    <th
      className="px-4 py-3 text-left font-medium text-xs uppercase tracking-wider cursor-pointer select-none transition-colors hover:text-[var(--accent)]"
      style={{
        background: "var(--bg-elevated)",
        color: isActive ? "var(--accent)" : "var(--text-muted)",
        borderBottom: `1px solid var(--border)`,
      }}
      onClick={() => onSort(column)}
    >
      <span className="flex items-center gap-1">
        {label}
        {isActive && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            {sortDirection === "asc" ? (
              <path d="M12 19V5m-7 7l7-7 7 7" />
            ) : (
              <path d="M12 5v14m-7-7l7 7 7-7" />
            )}
          </svg>
        )}
      </span>
    </th>
  );
}
