export default function ProductPage() {
  return (
    <div className="max-w-[900px] mx-auto px-6 py-12">
      {/* Hero */}
      <section className="text-center mb-16">
        <h1 className="text-4xl font-bold mb-3 bg-gradient-to-r from-white to-[var(--accent)] bg-clip-text text-transparent">
          LeadFish
        </h1>
        <p className="text-xl text-[var(--text-secondary)] mb-2">
          The Intelligent Email Discovery Agent
        </p>
        <p className="text-sm text-[var(--text-muted)] max-w-lg mx-auto">
          AI-powered web navigation that finds contact emails existing tools can&apos;t.
          Built on TinyFish Web Agent for real-time, multi-step web discovery.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
          v0.1 · March 2026 · TinyFish Hackathon
        </div>
      </section>

      {/* The Problem */}
      <section className="mb-14">
        <SectionTitle number="01" title="The Problem" />
        <div className="grid md:grid-cols-2 gap-4 mb-6">
          <ProblemCard
            title="Database Blind Spots"
            description="Apollo, Hunter.io, and ZoomInfo rely on pre-indexed databases. They work great for enterprise contacts at big companies — but fail for small businesses, freelancers, and anyone without a LinkedIn presence."
          />
          <ProblemCard
            title="The Manual Research Tax"
            description="When databases fail, sales reps spend 15-30 minutes manually Googling, navigating websites, checking social profiles, and piecing together contact info. This doesn't scale."
          />
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          <StatBox value="68%" label="of small business contacts missing from Apollo/Hunter" />
          <StatBox value="23 min" label="average manual research time per hard-to-find contact" />
          <StatBox value="$4.2B" label="B2B contact data market, growing 12% YoY" />
        </div>
      </section>

      {/* The Insight */}
      <section className="mb-14">
        <SectionTitle number="02" title="The Insight" />
        <blockquote className="border-l-4 pl-6 py-3 my-6 text-lg italic text-[var(--text-secondary)]" style={{ borderColor: "var(--accent)" }}>
          &ldquo;The best email finder isn&apos;t a bigger database — it&apos;s an agent that knows how to research like a human, but at machine speed.&rdquo;
        </blockquote>
        <p className="text-[var(--text-secondary)]">
          LeadFish doesn&apos;t look up emails in a static index. It <strong className="text-[var(--text-primary)]">actively navigates the web</strong> — clicking through contact pages, reading JavaScript-rendered content, checking social media bios, and following cross-site trails — just like a human researcher would, but in seconds instead of minutes.
        </p>
      </section>

      {/* How It Works */}
      <section className="mb-14">
        <SectionTitle number="03" title="How It Works" />
        <div className="space-y-4 my-8">
          <FlowStep number={1} title="Parse Intent" description="User describes who they're looking for in plain English. The agent extracts the target name, business, and location." color="var(--accent)" />
          <FlowArrow />
          <FlowStep number={2} title="Web Search" description="TinyFish navigates Google to find the target's online presence — website, social profiles, directory listings." color="var(--accent)" />
          <FlowArrow />
          <FlowStep number={3} title="Smart Extraction" description="The agent scans the primary website for emails, names, and contact page links. Regex extraction catches mailto: links and email patterns." color="var(--success)" />
          <FlowArrow />
          <FlowStep number={4} title="Deep Navigation" description="If only generic emails found (info@, contact@), TinyFish navigates to about pages, team directories, and social profiles to find personal contacts." color="var(--warning)" />
          <FlowArrow />
          <FlowStep number={5} title="Confidence Scoring" description="Results are ranked by confidence. Personal emails from primary sources score highest. Generic emails and secondary sources score lower." color="var(--success)" />
        </div>
      </section>

      {/* Architecture */}
      <section className="mb-14">
        <SectionTitle number="04" title="Three-Mode Architecture" />
        <div className="grid md:grid-cols-3 gap-6 my-8">
          <LayerCard
            tag="QUICK SEARCH"
            tagColor="var(--success)"
            title="Single Contact"
            items={[
              "One name/business query at a time",
              "Fast path: regex + mailto + meta tags",
              "Deep path: multi-step web navigation",
              "Results in 30-90 seconds",
            ]}
          />
          <LayerCard
            tag="BATCH QUEUE"
            tagColor="var(--accent)"
            title="Multiple Independent Searches"
            items={[
              "Upload a list of contacts to find",
              "Each runs as an independent Quick Search",
              "Parallel execution across queue",
              "Progress tracking and partial results",
            ]}
          />
          <LayerCard
            tag="TRAWL"
            tagColor="var(--warning)"
            title="Org-Wide Discovery"
            items={[
              "Submit a bulk query like \"100 math teachers at TDSB\"",
              "Sequential funnel finds org directories",
              "Parallel fan-out scrapes individual pages",
              "Email pattern detection fills gaps",
            ]}
          />
        </div>
        <LayerCard
          tag="REASONING"
          tagColor="var(--warning)"
          title="AI Orchestration Layer"
          items={[
            "Decides which strategy to use based on what's found so far",
            "Generic email found? Keep looking for personal contacts",
            "No email on site? Try Facebook, LinkedIn, Twitter",
            "Found a name but no email? Generate patterns and expand search",
          ]}
        />
      </section>

      {/* Trawl: Bulk Discovery Mode */}
      <section className="mb-14">
        <SectionTitle number="05" title="Trawl: Bulk Discovery Mode" />
        <p className="text-[var(--text-secondary)] mb-6">
          Submit a query like <strong className="text-[var(--text-primary)]">&ldquo;Find 100 math teachers at TDSB&rdquo;</strong> and the agent finds contacts at scale. Trawl combines a sequential research funnel with massively parallel extraction to discover dozens or hundreds of contacts from a single query.
        </p>
        <div className="space-y-4 my-8">
          <FlowStep number={1} title="Query Understanding" description="The agent parses the bulk request — who you're looking for, how many, at which organization — and builds a research plan." color="var(--accent)" />
          <FlowArrow />
          <FlowStep number={2} title="Search Plan" description="Identifies the best sources: staff directories, department pages, public records, LinkedIn listings. Prioritizes structured data sources over unstructured ones." color="var(--accent)" />
          <FlowArrow />
          <FlowStep number={3} title="Source Discovery" description="Sequential funnel: 2-3 TinyFish calls locate the organization, navigate to the right directory or department page, and map out the available contact listings." color="var(--success)" />
          <FlowArrow />
          <FlowStep number={4} title="Parallel Extraction" description="Parallel explosion: 10-50+ concurrent TinyFish browser sessions fan out simultaneously, each scraping an individual profile or contact page. Results stream in real-time as each session completes." color="var(--warning)" />
          <FlowArrow />
          <FlowStep number={5} title="Pattern Cracking" description="Email pattern detection: finds known emails, reverse-engineers the org's email format (e.g. first.last@tdsb.on.ca), and generates candidate emails for contacts without published addresses." color="var(--success)" />
        </div>
        <div className="rounded-xl p-5 border my-6" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
          <h4 className="font-semibold text-[var(--text-primary)] mb-3">The Key Insight</h4>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            Trawl&apos;s power comes from the <strong className="text-[var(--text-primary)]">sequential → parallel</strong> architecture. The first phase is a narrow funnel that takes 2-3 smart calls to locate the right directory. Then the pipeline explodes into 10-50+ concurrent browser sessions, each independently scraping a single contact page.
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <LayerCard
              tag="SEQUENTIAL FUNNEL"
              tagColor="var(--accent)"
              title="2-3 Calls"
              items={[
                "Find the organization's website",
                "Navigate to staff directory or department page",
                "Map out all available contact listings",
              ]}
            />
            <LayerCard
              tag="PARALLEL EXPLOSION"
              tagColor="var(--warning)"
              title="10-50+ Concurrent Sessions"
              items={[
                "Each session scrapes one contact page",
                "Results stream in as sessions complete",
                "Pattern detection runs across all results",
              ]}
            />
          </div>
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          Export results to CSV or JSON for outreach tools, CRMs, or mail merge.
        </p>
      </section>

      {/* TinyFish Integration */}
      <section className="mb-14">
        <SectionTitle number="06" title="TinyFish as Core Infrastructure" />
        <p className="text-[var(--text-secondary)] mb-6">
          LeadFish is built entirely on the TinyFish Web Agent API. Every web interaction — from Google searches to social media profile scans — goes through TinyFish&apos;s real browser infrastructure.
        </p>
        <div className="rounded-xl p-6 font-mono text-sm overflow-x-auto" style={{ background: "#0d1117" }}>
          <div className="text-[var(--text-muted)]">{"// Every discovery step uses TinyFish"}</div>
          <div className="mt-2">
            <span className="text-purple-400">const</span>{" "}
            <span className="text-blue-300">result</span>{" "}
            <span className="text-white">=</span>{" "}
            <span className="text-purple-400">await</span>{" "}
            <span className="text-yellow-300">runTinyFish</span>
            <span className="text-white">({"{"}</span>
          </div>
          <div className="pl-4">
            <span className="text-blue-300">url</span>
            <span className="text-white">:</span>{" "}
            <span className="text-green-400">&quot;https://www.google.com&quot;</span>
            <span className="text-white">,</span>
          </div>
          <div className="pl-4">
            <span className="text-blue-300">goal</span>
            <span className="text-white">:</span>{" "}
            <span className="text-green-400">&quot;Search for Joe&apos;s Pizza Brooklyn, return top 5 results as JSON&quot;</span>
          </div>
          <div><span className="text-white">{"}"})</span></div>
          <div className="mt-4 text-[var(--text-muted)]">{"// TinyFish handles: real browser, JS rendering, bot protection"}</div>
          <div className="text-[var(--text-muted)]">{"// LeadFish handles: strategy, chaining, scoring, presentation"}</div>
        </div>
      </section>

      {/* Competitive Position */}
      <section className="mb-14">
        <SectionTitle number="07" title="Competitive Position" />
        <div className="overflow-x-auto my-8">
          <table className="w-full text-sm" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <thead>
              <tr>
                <th className="text-left p-3 font-medium text-[var(--text-muted)]" style={{ background: "var(--bg-elevated)", borderTopLeftRadius: "8px" }}>Feature</th>
                <th className="text-left p-3 font-medium text-[var(--text-muted)]" style={{ background: "var(--bg-elevated)" }}>Apollo / Hunter</th>
                <th className="text-left p-3 font-medium text-[var(--text-muted)]" style={{ background: "var(--bg-elevated)" }}>Manual Research</th>
                <th className="text-left p-3 font-medium" style={{ background: "var(--accent)", color: "white", borderTopRightRadius: "8px" }}>LeadFish</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Small business coverage", "Low", "High", "High"],
                ["Speed per contact", "Instant (if indexed)", "15-30 min", "30-90 sec"],
                ["Dynamic/JS pages", "No", "Yes (manual)", "Yes (automated)"],
                ["Multi-step reasoning", "No", "Yes (manual)", "Yes (automated)"],
                ["Social media cross-ref", "Limited", "Yes (manual)", "Yes (automated)"],
                ["Confidence scoring", "Binary", "Subjective", "Algorithmic"],
                ["Transparent reasoning", "No", "N/A", "Full chain visible"],
                ["Bulk org discovery", "Limited", "Hours per org", "Automated pipeline"],
                ["Scales with team", "Yes", "No", "Yes"],
              ].map(([feature, apollo, manual, leadfish], i) => (
                <tr key={i} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="p-3 border-b text-[var(--text-primary)]" style={{ borderColor: "var(--border)" }}>{feature}</td>
                  <td className="p-3 border-b text-[var(--text-secondary)]" style={{ borderColor: "var(--border)" }}>{apollo}</td>
                  <td className="p-3 border-b text-[var(--text-secondary)]" style={{ borderColor: "var(--border)" }}>{manual}</td>
                  <td className="p-3 border-b font-medium text-[var(--accent)]" style={{ borderColor: "var(--border)" }}>{leadfish}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* What This Is Not */}
      <section className="mb-14">
        <SectionTitle number="08" title="What This Is Not" />
        <div className="space-y-3 my-6">
          {[
            "Not a database — we don't pre-index the web. Every search is live, real-time discovery.",
            "Not a simple scraper — we don't just regex a page. The agent reasons about where to look next.",
            "Not a WHOIS lookup — we go far beyond domain registration records.",
            "Not a spam tool — designed for legitimate sales outreach with confidence scoring and source attribution.",
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-lg" style={{ background: "var(--bg-secondary)" }}>
              <span className="text-[var(--error)] mt-0.5 flex-shrink-0">✕</span>
              <span className="text-[var(--text-secondary)] text-sm">{item}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Line */}
      <section className="text-center py-12">
        <p className="text-2xl font-semibold text-[var(--text-primary)] max-w-lg mx-auto">
          The future of B2B prospecting isn&apos;t a bigger database.
          <br />
          <span className="text-[var(--accent)]">It&apos;s an agent that can research.</span>
        </p>
      </section>
    </div>
  );
}

function SectionTitle({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="text-xs font-mono text-[var(--accent)]">{number}</span>
      <h2 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h2>
    </div>
  );
}

function ProblemCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="p-5 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
      <h3 className="font-semibold text-[var(--text-primary)] mb-2">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)]">{description}</p>
    </div>
  );
}

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="p-4 rounded-xl text-center" style={{ background: "var(--bg-secondary)" }}>
      <div className="text-2xl font-bold text-[var(--accent)]">{value}</div>
      <div className="text-xs text-[var(--text-muted)] mt-1">{label}</div>
    </div>
  );
}

function FlowStep({ number, title, description, color }: { number: number; title: string; description: string; color: string }) {
  return (
    <div className="flex items-start gap-4 p-4 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold text-white" style={{ background: color }}>
        {number}
      </div>
      <div>
        <h3 className="font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{description}</p>
      </div>
    </div>
  );
}

function FlowArrow() {
  return (
    <div className="flex justify-center">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
        <path d="M12 5v14m-7-7 7 7 7-7" />
      </svg>
    </div>
  );
}

function LayerCard({ tag, tagColor, title, items }: { tag: string; tagColor: string; title: string; items: string[] }) {
  return (
    <div className="p-5 rounded-xl border" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-mono px-2 py-0.5 rounded font-medium" style={{ background: `${tagColor}20`, color: tagColor }}>
          {tag}
        </span>
        <h3 className="font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="text-sm text-[var(--text-secondary)] flex items-start gap-2">
            <span className="text-[var(--text-muted)] mt-0.5">→</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
