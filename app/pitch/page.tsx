export default function PitchPage() {
  return (
    <div className="max-w-[900px] mx-auto px-6 py-12">
      {/* Hero */}
      <section className="text-center mb-20 pt-8">
        <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-white to-[var(--accent)] bg-clip-text text-transparent">
          LeadFish
        </h1>
        <p className="text-xl text-[var(--text-secondary)] max-w-lg mx-auto">
          The AI agent that finds contact emails existing tools can&apos;t.
          <br />
          You search. It navigates. You get results.
        </p>
      </section>

      {/* 01 - The Problem */}
      <PitchSection number="01" title="The Problem">
        <p className="text-[var(--text-secondary)] text-lg mb-6">
          B2B sales teams waste millions of hours researching contact information for prospects that don&apos;t appear in traditional databases.
        </p>
        <div className="grid md:grid-cols-2 gap-4 mb-8">
          <div className="p-5 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
            <h3 className="font-semibold text-[var(--text-primary)] mb-2">Contact Databases</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Apollo, Hunter.io, and ZoomInfo cover enterprise contacts well. But they fail for the <strong className="text-[var(--text-primary)]">long tail</strong> — small businesses, freelancers, local shops, non-English sites, contacts buried in dynamic pages.
            </p>
            <div className="mt-3 text-xs text-[var(--error)]">Coverage gap: 60-70% of small business contacts</div>
          </div>
          <div className="p-5 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
            <h3 className="font-semibold text-[var(--text-primary)] mb-2">Manual Research</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              When databases fail, reps Google, navigate websites, check social profiles, and piece together contact info manually. <strong className="text-[var(--text-primary)]">23 minutes per contact</strong> on average.
            </p>
            <div className="mt-3 text-xs text-[var(--error)]">At scale: $15-30/hour × 23 min = $5.75-$11.50 per contact</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <StatCard value="$4.2B" label="B2B contact data market" />
          <StatCard value="68%" label="SMB contacts missing from databases" />
          <StatCard value="23 min" label="avg manual research per contact" />
        </div>
      </PitchSection>

      {/* 02 - The Insight */}
      <PitchSection number="02" title="The Insight">
        <blockquote className="border-l-4 pl-6 py-4 my-6 text-xl text-[var(--text-secondary)]" style={{ borderColor: "var(--accent)" }}>
          &ldquo;The best email finder isn&apos;t a bigger database. It&apos;s an agent that researches like a human — at machine speed.&rdquo;
        </blockquote>
        <p className="text-[var(--text-secondary)] text-lg">
          AI web agents (via TinyFish) can now do what only humans could before: navigate real websites, read JavaScript-rendered content, follow cross-site trails, and reason about where contact information might be hiding. The missing piece was never data — it was <strong className="text-[var(--text-primary)]">agency</strong>.
        </p>
      </PitchSection>

      {/* 03 - How It Works */}
      <PitchSection number="03" title="How It Works">
        <div className="space-y-1 my-8">
          {[
            { step: "1", label: "User describes who to find", desc: "\"Find the email for the owner of Joe's Pizza in Brooklyn\"", color: "var(--text-primary)" },
            { step: "2", label: "Agent searches the web", desc: "TinyFish navigates Google, finds the business website", color: "var(--accent)" },
            { step: "3", label: "Agent scans & extracts", desc: "Navigates pages, extracts emails, names, and social links", color: "var(--accent)" },
            { step: "4", label: "Agent goes deeper if needed", desc: "Follows links to about pages, social profiles, directories", color: "var(--warning)" },
            { step: "5", label: "Results with confidence scores", desc: "Ranked contacts with source attribution and reasoning chain", color: "var(--success)" },
            { step: "6", label: "Trawl mode: bulk discovery", desc: "Submit a target like '100 math teachers at TDSB' — agent finds the org, maps the directory, and fans out", color: "#a855f7" },
            { step: "7", label: "Parallel extraction at scale", desc: "10-50+ browser sessions scraping simultaneously. 100 contacts in the time it takes to manually find 3.", color: "#a855f7" },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-4 p-4">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold text-white"
                style={{ background: item.color === "var(--text-primary)" ? "var(--bg-surface)" : item.color }}
              >
                {item.step}
              </div>
              <div>
                <div className="font-semibold text-[var(--text-primary)]">{item.label}</div>
                <div className="text-sm text-[var(--text-muted)] mt-0.5">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </PitchSection>

      {/* 04 - Architecture */}
      <PitchSection number="04" title="The Architecture">
        <p className="text-[var(--text-secondary)] mb-6">
          LeadFish uses TinyFish Web Agent as its core infrastructure. The architecture separates <strong className="text-[var(--text-primary)]">strategy</strong> (AI reasoning about where to look) from <strong className="text-[var(--text-primary)]">execution</strong> (TinyFish navigating real browsers).
        </p>
        <div className="space-y-4">
          <ArchLayer
            label="Strategy Layer"
            color="var(--warning)"
            description="AI decides: which sites to visit, whether to go deeper, when to try social media, how to score results"
          />
          <ArchLayer
            label="Execution Layer (TinyFish)"
            color="var(--accent)"
            description="Real browser navigation: Google search, website scanning, JS rendering, social profile reading, cookie/popup handling"
          />
          <ArchLayer
            label="Extraction Layer"
            color="var(--success)"
            description="Pattern matching: regex email extraction, mailto: parsing, structured data extraction, confidence scoring"
          />
          <ArchLayer
            label="Trawl Pipeline"
            color="#a855f7"
            description="Query parsing → source discovery → parallel fan-out (10-50+ concurrent TinyFish sessions) → pattern cracking → email generation"
          />
        </div>
        <div className="mt-6 p-4 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
          <div className="text-xs font-mono text-[var(--text-muted)] mb-1">Design guarantee:</div>
          <div className="text-sm text-[var(--text-primary)]">
            TinyFish handles all web interaction. LeadFish never scrapes directly — every page visit goes through TinyFish&apos;s managed browser infrastructure with proper session handling, stealth mode, and proxy support.
          </div>
        </div>
      </PitchSection>

      {/* 05 - Why This Needs to Exist Now */}
      <PitchSection number="05" title="Why This Needs to Exist Now">
        <div className="grid md:grid-cols-2 gap-4 my-6">
          {[
            {
              title: "AI Web Agents Are Ready",
              desc: "TinyFish and similar platforms have made programmatic web browsing reliable and affordable. The infrastructure didn't exist 18 months ago.",
            },
            {
              title: "SMB Economy Is Growing",
              desc: "Small businesses are the backbone of every economy but remain invisible to existing sales intelligence tools.",
            },
            {
              title: "Outbound Is Getting Harder",
              desc: "Email deliverability demands accuracy. Wrong emails hurt sender reputation. High-confidence contacts are a competitive advantage.",
            },
            {
              title: "Manual Research Doesn't Scale",
              desc: "AI SDRs are emerging but they all depend on contact databases. Without good emails, the whole pipeline breaks.",
            },
          ].map((item, i) => (
            <div key={i} className="p-5 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
              <h3 className="font-semibold text-[var(--text-primary)] mb-2">{item.title}</h3>
              <p className="text-sm text-[var(--text-secondary)]">{item.desc}</p>
            </div>
          ))}
        </div>
      </PitchSection>

      {/* 06 - Why Constraints Win */}
      <PitchSection number="06" title="Why Constraints Win">
        <div className="space-y-3 my-6">
          {[
            { constraint: "Agent never fabricates emails", result: "Confidence scoring based on real sources, not hallucination" },
            { constraint: "Every discovery step is logged", result: "Full reasoning chain — users see exactly how each email was found" },
            { constraint: "TinyFish for all web access", result: "Consistent browser environment, bot protection handling, session management" },
            { constraint: "Personal > generic priority", result: "Agent keeps searching even after finding info@ — optimizes for actionable contacts" },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-4 p-4 rounded-xl" style={{ background: "var(--bg-secondary)" }}>
              <span className="text-[var(--success)] flex-shrink-0 mt-1">✓</span>
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">{item.constraint}</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">{item.result}</div>
              </div>
            </div>
          ))}
        </div>
      </PitchSection>

      {/* 07 - Business Model */}
      <PitchSection number="07" title="The Business">
        <p className="text-[var(--text-secondary)] mb-6">
          LeadFish targets a clear wedge in the $4.2B contact data market: the contacts that existing tools miss entirely.
        </p>
        <div className="grid md:grid-cols-3 gap-4 my-6">
          <div className="p-5 rounded-xl text-center" style={{ background: "var(--bg-secondary)" }}>
            <div className="text-2xl font-bold text-[var(--accent)]">Pay-per-find</div>
            <div className="text-xs text-[var(--text-muted)] mt-1">Credits consumed per successful discovery. No monthly fee for unused searches.</div>
          </div>
          <div className="p-5 rounded-xl text-center" style={{ background: "var(--bg-secondary)" }}>
            <div className="text-2xl font-bold text-[var(--accent)]">API-first</div>
            <div className="text-xs text-[var(--text-muted)] mt-1">Embed in existing CRMs and sales tools. Works where your team already works.</div>
          </div>
          <div className="p-5 rounded-xl text-center" style={{ background: "var(--bg-secondary)" }}>
            <div className="text-2xl font-bold text-[var(--accent)]">Team plans</div>
            <div className="text-xs text-[var(--text-muted)] mt-1">Shared credit pools, team discovery history, and collaborative research.</div>
          </div>
        </div>
        <div className="p-4 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--accent)" }}>
          <div className="text-sm text-[var(--text-primary)]">
            <strong>Unit economics:</strong> Single discovery: ~$0.05-0.15 in TinyFish API credits (2-4 page navigations), sell at $0.50-1.00.
            Trawl (bulk): ~$1-3 per org (10-50 sessions), sell at $15-25 per trawl. Higher volume, higher margin.
            {" "}<strong className="text-[var(--accent)]">5-10x gross margin</strong> with zero marginal infrastructure cost.
          </div>
        </div>
      </PitchSection>

      {/* 08 - The Bottom Line */}
      <section className="text-center py-16 mb-8">
        <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-4">The Bottom Line</h2>
        <p className="text-xl text-[var(--text-secondary)] max-w-xl mx-auto mb-6">
          The B2B contact data market has a $4.2B hole shaped like every small business, freelancer, and non-enterprise professional that existing databases ignore.
        </p>
        <p className="text-2xl font-semibold max-w-lg mx-auto">
          <span className="text-[var(--accent)]">LeadFish fills that hole</span> — not with a bigger database, but with an agent that can research individual contacts and trawl entire organizations at scale.
        </p>
      </section>
    </div>
  );
}

function PitchSection({ number, title, children }: { number: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mb-16">
      <div className="flex items-center gap-3 mb-6">
        <span className="text-xs font-mono px-2 py-1 rounded" style={{ background: "var(--bg-elevated)", color: "var(--accent)" }}>
          {number}
        </span>
        <h2 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="p-4 rounded-xl text-center" style={{ background: "var(--bg-secondary)" }}>
      <div className="text-2xl font-bold text-[var(--accent)]">{value}</div>
      <div className="text-xs text-[var(--text-muted)] mt-1">{label}</div>
    </div>
  );
}

function ArchLayer({ label, color, description }: { label: string; color: string; description: string }) {
  return (
    <div className="p-4 rounded-xl border-l-4" style={{ background: "var(--bg-secondary)", borderColor: color }}>
      <div className="text-sm font-semibold" style={{ color }}>{label}</div>
      <div className="text-sm text-[var(--text-secondary)] mt-1">{description}</div>
    </div>
  );
}
