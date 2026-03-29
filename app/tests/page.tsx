"use client";

import { useState } from "react";

interface TestCase {
  phrase: string;
  expected: string;
  toolChain: string[];
  category?: string;
}

interface TestSection {
  icon: string;
  title: string;
  color: string;
  cases: TestCase[];
}

const TEST_SECTIONS: TestSection[] = [
  {
    icon: "🏪",
    title: "Small Business Discovery",
    color: "var(--accent)",
    cases: [
      {
        phrase: "Find the email for the owner of Levain Bakery in New York",
        expected: "Discovers website → scans contact/about page → finds owner email with name and title",
        toolChain: ["Google Search", "Website Scan", "Contact Page", "Score & Rank"],
      },
      {
        phrase: "Find contact email for Tartine Bakery San Francisco",
        expected: "Finds tartinebakery.com → extracts email from contact page or footer",
        toolChain: ["Google Search", "Website Scan", "Email Extraction"],
      },
      {
        phrase: "Find the email for Joe's Pizza Brooklyn",
        expected: "Navigates to website → finds generic email → checks social media for personal contact",
        toolChain: ["Google Search", "Website Scan", "Social Media", "Score & Rank"],
      },
    ],
  },
  {
    icon: "👤",
    title: "Individual / Freelancer Discovery",
    color: "var(--success)",
    cases: [
      {
        phrase: "Find the email for the founder of Indie Hackers",
        expected: "Identifies Courtland Allen → finds personal email via website or social profiles",
        toolChain: ["Google Search", "Website Scan", "Social Media", "Cross-Reference"],
      },
      {
        phrase: "Find email for Sarah Drasner at Google",
        expected: "Discovers personal site → finds email or infers pattern from public sources",
        toolChain: ["Google Search", "Personal Site", "Social Profiles"],
      },
    ],
  },
  {
    icon: "🎣",
    title: "Trawl: Bulk Organization Discovery",
    color: "#a855f7",
    cases: [
      {
        phrase: "Find 100 math teachers at Toronto District School Board",
        expected:
          "Parses query → finds TDSB website → locates school directory → fans out across school staff pages in parallel → pattern cracks @tdsb.on.ca emails",
        toolChain: ["Query Parse", "Google Search", "Directory Navigate", "Parallel Extraction ×10", "Pattern Crack"],
        category: "flagship",
      },
      {
        phrase: "Find the marketing team at Shopify",
        expected:
          "Identifies Shopify → navigates to team/about page → extracts marketing team members → detects email pattern",
        toolChain: ["Query Parse", "Google Search", "Team Page", "Parallel Extraction", "Pattern Crack"],
      },
      {
        phrase: "Find plumbers in Brooklyn with their emails",
        expected:
          "Searches business directories → collects listings from Yelp/Google Maps → visits individual websites in parallel → extracts contact info",
        toolChain: ["Query Parse", "Directory Search", "Parallel Site Scan ×10", "Email Extraction"],
        category: "flagship",
      },
      {
        phrase: "Find teachers at a completely made up school district XYZ123",
        expected: "Searches, finds nothing matching, returns empty results with explanation",
        toolChain: ["Query Parse", "Google Search", "No Results Handler"],
        category: "error",
      },
    ],
  },
  {
    icon: "🌐",
    title: "Dynamic / JS-Rendered Pages",
    color: "var(--warning)",
    cases: [
      {
        phrase: "Find the contact email for the restaurant at momofuku.com",
        expected: "TinyFish navigates JS-rendered site → finds email hidden behind dynamic rendering",
        toolChain: ["Direct Navigate", "JS Render", "Email Extraction"],
        category: "TinyFish-critical",
      },
      {
        phrase: "Find the email for the manager of Blue Bottle Coffee Oakland",
        expected: "Navigates single-page app → extracts location-specific contact info",
        toolChain: ["Google Search", "SPA Navigate", "Location Filter", "Email Extraction"],
        category: "TinyFish-critical",
      },
    ],
  },
  {
    icon: "🔗",
    title: "Cross-Site Chain Discovery",
    color: "#a855f7",
    cases: [
      {
        phrase: "Find the email for the owner of a small pottery studio in Portland called Notary Ceramics",
        expected: "Website → Instagram link → bio email. Chains across multiple sites to find contact.",
        toolChain: ["Google Search", "Website Scan", "Instagram Navigate", "Bio Extraction"],
        category: "flagship",
      },
      {
        phrase: "Find the personal email of the founder of Basecamp",
        expected: "Identifies Jason Fried → checks personal blog, HEY email, social profiles",
        toolChain: ["Google Search", "Website Scan", "Blog Navigate", "Social Cross-Reference"],
        category: "flagship",
      },
    ],
  },
  {
    icon: "⚠️",
    title: "Edge Cases & Error Handling",
    color: "var(--error)",
    cases: [
      {
        phrase: "Find the email for asdfghjkl company",
        expected: "Returns no results gracefully with explanation that no matching business was found",
        toolChain: ["Google Search", "No Results Handler"],
        category: "error",
      },
      {
        phrase: "Find the email for a completely fictional person named Zxcvbnm Qwerty",
        expected: "Searches, finds nothing, returns empty results with 0 confidence",
        toolChain: ["Google Search", "No Match"],
        category: "error",
      },
      {
        phrase: "Find email for Apple Inc",
        expected: "Returns generic emails (likely feedback@apple.com) with low confidence — explains enterprise contacts need specialized tools",
        toolChain: ["Google Search", "Website Scan", "Generic Email Warning"],
        category: "warning",
      },
    ],
  },
  {
    icon: "🔍",
    title: "Ambiguous Queries",
    color: "var(--text-muted)",
    cases: [
      {
        phrase: "Find the email for John",
        expected: "Attempts search but returns low-confidence results due to ambiguity",
        toolChain: ["Google Search", "Broad Results", "Low Confidence"],
        category: "warning",
      },
      {
        phrase: "Find emails for pizza places in Brooklyn",
        expected: "Returns multiple results from top search hits — demonstrates batch-like capability",
        toolChain: ["Google Search", "Multi-Site Scan", "Aggregate Results"],
      },
    ],
  },
];

export default function TestsPage() {
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="max-w-[900px] mx-auto px-6 py-12">
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Test Cases</h1>
        <p className="text-[var(--text-secondary)]">
          Interactive reference for demoing LeadFish. Click any phrase to copy it,
          then paste it into the app.
        </p>
      </div>

      <div className="space-y-8">
        {TEST_SECTIONS.map((section, si) => (
          <div key={si}>
            <div className="flex items-center gap-3 mb-4">
              <span className="text-xl">{section.icon}</span>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">{section.title}</h2>
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{ background: `${section.color}20`, color: section.color }}
              >
                {section.cases.length} test{section.cases.length > 1 ? "s" : ""}
              </span>
            </div>

            <div className="space-y-3">
              {section.cases.map((tc, ci) => {
                const id = `${si}-${ci}`;
                const isCopied = copiedIndex === id;

                return (
                  <div
                    key={ci}
                    onClick={() => copyToClipboard(tc.phrase, id)}
                    className="p-4 rounded-xl border cursor-pointer transition-all hover:border-[var(--accent)] group"
                    style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                            &ldquo;{tc.phrase}&rdquo;
                          </span>
                          {tc.category && (
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                              style={{
                                background:
                                  tc.category === "flagship"
                                    ? "var(--accent)"
                                    : tc.category === "error"
                                    ? "var(--error)"
                                    : tc.category === "warning"
                                    ? "var(--warning)"
                                    : "var(--accent)",
                                color: "white",
                              }}
                            >
                              {tc.category}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                          <strong>Expected:</strong> {tc.expected}
                        </p>
                        <div className="flex items-center gap-1 mt-2 flex-wrap">
                          {tc.toolChain.map((tool, ti) => (
                            <span key={ti} className="flex items-center gap-1">
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                                style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}
                              >
                                {tool}
                              </span>
                              {ti < tc.toolChain.length - 1 && (
                                <span className="text-[var(--text-muted)] text-[10px]">→</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex-shrink-0 mt-1">
                        {isCopied ? (
                          <span className="text-xs text-[var(--success)]">Copied!</span>
                        ) : (
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="var(--text-muted)"
                            strokeWidth="2"
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
