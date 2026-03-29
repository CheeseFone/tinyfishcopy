import { runTinyFish, parseJsonFromResult, autoBrowserProfile } from "@/lib/tinyfish";
import { searchWeb } from "@/lib/search";
import { quickScrape } from "@/lib/scrape";

export const maxDuration = 300;

// ─── Types ───────────────────────────────────────────────────────────────────

interface ParsedCriteria {
  target_role: string;
  organization: string | null;
  region: string | null;
  quantity: number;
  org_type: "education" | "corporate" | "government" | "nonprofit" | "small_business" | "unknown";
}

interface Target {
  url: string;
  name: string;
}

interface Contact {
  name: string;
  email: string | null;
  role: string | null;
  org: string | null;
  confidence: number;
  source: string;
}

type TrawlEvent =
  | { type: "parsed"; criteria: ParsedCriteria }
  | { type: "plan"; strategy: string[] }
  | { type: "phase"; phase: number; title: string; status: "running" | "complete" | "error"; detail?: string }
  | { type: "targets"; targets: Target[] }
  | { type: "session"; id: number; url: string; status: "running" | "complete" | "error"; detail?: string }
  | { type: "contact"; name: string; email: string | null; role: string | null; org: string | null; confidence: number; source: string }
  | { type: "pattern"; domain: string; format: string; samples: string[] }
  | { type: "result"; contacts: Contact[]; stats: { total_found: number; with_email: number; pattern_generated: number; total_sessions: number } }
  | { type: "error"; message: string };

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sendEvent(controller: ReadableStreamDefaultController, event: TrawlEvent) {
  const encoder = new TextEncoder();
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
}

// ─── Phase 1: Query Understanding (heuristic parsing) ───────────────────────

const ROLE_KEYWORDS = [
  "teacher", "professor", "instructor", "principal", "dean",
  "engineer", "developer", "designer", "manager", "director",
  "plumber", "electrician", "contractor", "lawyer", "doctor",
  "nurse", "dentist", "accountant", "therapist", "consultant",
  "analyst", "coordinator", "specialist", "advisor", "officer",
  "marketing", "sales", "recruiter", "founder", "ceo", "cto", "cfo",
  "vp", "president", "associate", "partner", "editor", "writer",
  "chef", "coach", "librarian", "counselor", "scientist",
  "researcher", "architect", "pharmacist", "technician",
];

const ORG_TYPE_SIGNALS: Record<string, ParsedCriteria["org_type"][]> = {
  // education
  school: ["education"], university: ["education"], college: ["education"],
  district: ["education"], "school board": ["education"], academy: ["education"],
  isd: ["education"], usd: ["education"],
  // government
  city: ["government"], county: ["government"], department: ["government"],
  municipality: ["government"], "city of": ["government"], state: ["government"],
  federal: ["government"], agency: ["government"], bureau: ["government"],
  // nonprofit
  foundation: ["nonprofit"], ngo: ["nonprofit"], charity: ["nonprofit"],
  "non-profit": ["nonprofit"], nonprofit: ["nonprofit"],
  // small_business
  plumber: ["small_business"], electrician: ["small_business"],
  contractor: ["small_business"], "in brooklyn": ["small_business"],
  "in queens": ["small_business"], shop: ["small_business"],
  clinic: ["small_business"], salon: ["small_business"],
  restaurant: ["small_business"], bakery: ["small_business"],
};

function parseQuery(query: string): ParsedCriteria {
  const q = query.toLowerCase().trim();

  // Extract quantity
  let quantity = 20; // default
  const qtyMatch = q.match(/(\d+)\s/);
  if (qtyMatch) {
    const n = parseInt(qtyMatch[1], 10);
    if (n >= 1 && n <= 10000) quantity = n;
  }

  // Extract region — look for "in <Location>" patterns
  let region: string | null = null;
  const regionMatch = query.match(/\bin\s+([A-Z][a-zA-Z\s]+?)(?:\s*$|\s+(?:at|for|from))/);
  if (regionMatch) {
    region = regionMatch[1].trim();
  } else {
    // Try trailing location after comma or "in"
    const trailingRegion = query.match(/\bin\s+([A-Z][a-zA-Z\s,]+)$/);
    if (trailingRegion) region = trailingRegion[1].trim();
  }

  // Extract organization — look for "at <Org>" patterns
  let organization: string | null = null;
  const atMatch = query.match(/\bat\s+(.+?)(?:\s+in\s+|\s*$)/i);
  if (atMatch) {
    organization = atMatch[1].trim();
  } else {
    const forMatch = query.match(/\bfor\s+(.+?)(?:\s+in\s+|\s*$)/i);
    if (forMatch) {
      // "for plumbers" is a role, "for Shopify" is an org — check if it starts uppercase
      const candidate = forMatch[1].trim();
      if (/^[A-Z]/.test(candidate) && !ROLE_KEYWORDS.some((r) => candidate.toLowerCase().startsWith(r))) {
        organization = candidate;
      }
    }
  }

  // Extract target role — the main noun/adjective describing who we're looking for
  let target_role = "contact";
  // Remove known phrases to isolate the role
  let roleText = q
    .replace(/find\s+/i, "")
    .replace(/search\s+for\s+/i, "")
    .replace(/get\s+/i, "")
    .replace(/look\s+for\s+/i, "")
    .replace(/emails?\s+for\s+/i, "")
    .replace(/the\s+/i, "")
    .replace(/\d+\s+/, "")
    .replace(/\bat\s+.+$/i, "")
    .replace(/\bin\s+[A-Z].+$/i, "")
    .replace(/\bfrom\s+.+$/i, "")
    .trim();

  // Check for role keywords in the remaining text
  for (const keyword of ROLE_KEYWORDS) {
    if (roleText.includes(keyword)) {
      // Grab the keyword and any preceding adjective (e.g., "math teacher")
      const roleRegex = new RegExp(`(\\w+\\s+)?${keyword}s?`, "i");
      const roleMatch = roleText.match(roleRegex);
      if (roleMatch) {
        target_role = roleMatch[0].trim().replace(/s$/, "");
        // If it's just the keyword with an "s", keep it clean
        if (target_role.toLowerCase() === keyword) target_role = keyword;
      }
      break;
    }
  }
  // If we still have "team" in the text
  if (target_role === "contact" && roleText.includes("team")) {
    const teamMatch = roleText.match(/(\w+)\s+team/i);
    if (teamMatch) target_role = teamMatch[1].trim();
  }

  // Determine org type
  let org_type: ParsedCriteria["org_type"] = "unknown";
  const qLower = q;
  for (const [signal, types] of Object.entries(ORG_TYPE_SIGNALS)) {
    if (qLower.includes(signal)) {
      org_type = types[0];
      break;
    }
  }
  // If no signal matched but we have a role that implies small_business + region
  if (org_type === "unknown" && region && !organization) {
    org_type = "small_business";
  }
  // If we have a named org but no type, guess corporate
  if (org_type === "unknown" && organization) {
    org_type = "corporate";
  }

  return { target_role, organization, region, quantity, org_type };
}

// ─── Phase 2: Search Plan ───────────────────────────────────────────────────

function buildStrategy(criteria: ParsedCriteria): string[] {
  const { org_type, organization, region, target_role } = criteria;

  switch (org_type) {
    case "education":
      return [
        `Search for ${organization || "the district"} official website`,
        `Navigate to staff directory or faculty listing`,
        `Extract ${target_role} listings from directory pages`,
        `Scrape contact details for each ${target_role} found`,
        `Detect email pattern across the ${organization || "district"} domain`,
        `Generate candidate emails for contacts missing addresses`,
      ];
    case "corporate":
      return [
        `Search for ${organization} company website and LinkedIn`,
        `Find team page, about page, or employee directory on ${organization} site`,
        `Identify ${target_role} team members from public pages`,
        `Extract contact details from profiles and pages`,
        `Detect email pattern for ${organization} domain`,
        `Generate candidate emails using discovered pattern`,
      ];
    case "government":
      return [
        `Search for ${organization || "the agency"} official government website`,
        `Navigate to staff directory or department listing`,
        `Locate ${target_role} positions in the public directory`,
        `Extract contact info from government directory pages`,
        `Detect email pattern for the government domain`,
        `Generate candidate emails for remaining contacts`,
      ];
    case "nonprofit":
      return [
        `Search for ${organization || "the organization"} website`,
        `Find team/staff page or annual report with staff listings`,
        `Extract ${target_role} contacts from organizational pages`,
        `Scrape available contact details`,
        `Detect email pattern and generate candidates`,
      ];
    case "small_business":
      return [
        `Search for ${target_role}s${region ? ` in ${region}` : ""} using business directories`,
        `Collect business listings from Google Maps, Yelp, and directory sites`,
        `Visit top business websites to extract contact info`,
        `Compile contact list with emails, phones, and addresses`,
      ];
    default:
      return [
        `Search for ${organization || target_role}${region ? ` in ${region}` : ""} online`,
        `Find directory or listing pages with ${target_role} information`,
        `Extract contact details from discovered pages`,
        `Analyze email patterns and generate candidates`,
      ];
  }
}

// ─── Phase 5: Pattern Cracking ──────────────────────────────────────────────

interface EmailPattern {
  domain: string;
  format: string;
  samples: string[];
}

function detectEmailPattern(contacts: Contact[]): EmailPattern | null {
  // Collect all real emails
  const emails = contacts.filter((c) => c.email).map((c) => c.email!);
  if (emails.length < 2) return null;

  // Find the most common domain
  const domainCounts: Record<string, number> = {};
  for (const email of emails) {
    const domain = email.split("@")[1]?.toLowerCase();
    if (domain && !["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com"].includes(domain)) {
      domainCounts[domain] = (domainCounts[domain] || 0) + 1;
    }
  }

  const sortedDomains = Object.entries(domainCounts).sort((a, b) => b[1] - a[1]);
  if (sortedDomains.length === 0) return null;
  const [domain] = sortedDomains[0];

  // Filter emails on this domain
  const domainEmails = emails.filter((e) => e.split("@")[1]?.toLowerCase() === domain);
  const samples = domainEmails.slice(0, 5);

  // Detect pattern from the local parts
  const localParts = domainEmails.map((e) => e.split("@")[0].toLowerCase());
  let format = "unknown";

  // first.last
  if (localParts.every((lp) => /^[a-z]+\.[a-z]+$/.test(lp))) {
    format = "first.last";
  }
  // firstlast
  else if (localParts.every((lp) => /^[a-z]{4,}$/.test(lp) && !lp.includes("."))) {
    format = "firstlast";
  }
  // flast (single char + last name)
  else if (localParts.every((lp) => /^[a-z][a-z]+$/.test(lp) && lp.length >= 3 && lp.length <= 10)) {
    // Could be flast or firstlast — check if first char + rest matches a known name
    format = "flast";
  }
  // first_last
  else if (localParts.every((lp) => /^[a-z]+_[a-z]+$/.test(lp))) {
    format = "first_last";
  }
  // first-last
  else if (localParts.every((lp) => /^[a-z]+-[a-z]+$/.test(lp))) {
    format = "first-last";
  }
  // firstl
  else if (localParts.every((lp) => /^[a-z]+[a-z]$/.test(lp) && lp.length <= 8)) {
    format = "firstl";
  }

  return { domain, format, samples };
}

function generateCandidateEmail(name: string, pattern: EmailPattern): string | null {
  const parts = name.trim().toLowerCase().split(/\s+/);
  if (parts.length < 2) return null;
  const first = parts[0].replace(/[^a-z]/g, "");
  const last = parts[parts.length - 1].replace(/[^a-z]/g, "");
  if (!first || !last) return null;

  switch (pattern.format) {
    case "first.last":
      return `${first}.${last}@${pattern.domain}`;
    case "firstlast":
      return `${first}${last}@${pattern.domain}`;
    case "flast":
      return `${first[0]}${last}@${pattern.domain}`;
    case "first_last":
      return `${first}_${last}@${pattern.domain}`;
    case "first-last":
      return `${first}-${last}@${pattern.domain}`;
    case "firstl":
      return `${first}${last[0]}@${pattern.domain}`;
    default:
      // Default to first.last as the most common
      return `${first}.${last}@${pattern.domain}`;
  }
}

// ─── Route Handler ──────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const body = await request.json();
  const query: string = body.query;

  if (!query || typeof query !== "string") {
    return Response.json({ error: "Query is required" }, { status: 400 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const contacts: Contact[] = [];
      let sessionCount = 0;
      let patternGenerated = 0;

      try {
        // ═══════════════════════════════════════════════════════════════════
        // PHASE 1: Query Understanding
        // ═══════════════════════════════════════════════════════════════════
        const criteria = parseQuery(query);
        sendEvent(controller, { type: "parsed", criteria });

        // ═══════════════════════════════════════════════════════════════════
        // PHASE 2: Search Plan
        // ═══════════════════════════════════════════════════════════════════
        const strategy = buildStrategy(criteria);
        sendEvent(controller, { type: "plan", strategy });

        // ═══════════════════════════════════════════════════════════════════
        // PHASE 3: Source Discovery (sequential TinyFish calls)
        // ═══════════════════════════════════════════════════════════════════

        // -- Call 1: DuckDuckGo search for the org or topic --
        const searchQuery = criteria.organization
          ? `${criteria.organization} ${criteria.target_role} staff directory`
          : `${criteria.target_role}s${criteria.region ? ` in ${criteria.region}` : ""} directory contact`;

        sendEvent(controller, {
          type: "phase",
          phase: 1,
          title: "Searching for organization website",
          status: "running",
        });

        let orgUrl: string | null = null;
        let searchResultsRaw: Array<{ title: string; url: string; description: string }> = [];

        try {
          searchResultsRaw = await searchWeb(searchQuery, 8);

          if (searchResultsRaw.length > 0) {
            orgUrl = searchResultsRaw[0].url;
          }

          sendEvent(controller, {
            type: "phase",
            phase: 1,
            title: "Searching for organization website",
            status: "complete",
            detail: `Found ${searchResultsRaw.length} results${orgUrl ? ` — primary: ${orgUrl}` : ""}`,
          });
        } catch (err) {
          sendEvent(controller, {
            type: "phase",
            phase: 1,
            title: "Searching for organization website",
            status: "error",
            detail: err instanceof Error ? err.message : "Search failed",
          });
        }

        if (!orgUrl && searchResultsRaw.length === 0) {
          // Abort early if we have nothing to work with
          sendEvent(controller, {
            type: "result",
            contacts: [],
            stats: { total_found: 0, with_email: 0, pattern_generated: 0, total_sessions: sessionCount },
          });
          return; // finally block will close controller
        }

        // -- Call 2: Navigate to org site, find directory/staff page --
        sendEvent(controller, {
          type: "phase",
          phase: 2,
          title: "Finding staff directory page",
          status: "running",
        });

        let directoryUrls: string[] = [];

        if (orgUrl) {
          const dirKeywords = ["staff", "team", "directory", "faculty", "people", "contact", "about", "get-in-touch", criteria.target_role.toLowerCase()];

          // Try fast HTTP scrape first, fall back to TinyFish
          try {
            const scrapeResult = await quickScrape(orgUrl);
            directoryUrls = scrapeResult.contactPages.filter((url) => {
              const lower = url.toLowerCase();
              return dirKeywords.some((kw) => lower.includes(kw));
            });
          } catch {
            // Fast scrape failed (PDF, bot-protected, etc.) — use TinyFish
          }

          // Fall back to TinyFish if fast scrape didn't find directory links
          if (directoryUrls.length === 0) {
            try {
              const siteResult = await runTinyFish(
                {
                  url: orgUrl,
                  goal: `Find links to staff directory, team page, or employee listing. Return JSON: {"directory_urls": ["https://full-url/staff"]}. Up to 5 URLs. Return ONLY JSON.`,
                  browser_profile: autoBrowserProfile(orgUrl),
                },
                undefined,
                180_000
              );
              sessionCount++;

              const parsed = parseJsonFromResult(siteResult.result) as Record<string, unknown> | null;
              if (parsed && Array.isArray(parsed.directory_urls)) {
                directoryUrls = (parsed.directory_urls as string[]).filter((u) => typeof u === "string" && u.startsWith("http"));
              }
            } catch {
              // TinyFish also failed — fall through to search results
            }
          }

          // Fall back to search results that look like directories
          if (directoryUrls.length === 0) {
            directoryUrls = searchResultsRaw
              .filter((r) => {
                const lower = (r.title + " " + (r.description || "")).toLowerCase();
                return dirKeywords.some((kw) => lower.includes(kw));
              })
              .map((r) => r.url)
              .slice(0, 3);
          }

          // Last resort: use the org URL itself
          if (directoryUrls.length === 0) {
            directoryUrls = [orgUrl];
          }

          sendEvent(controller, {
            type: "phase",
            phase: 2,
            title: "Finding staff directory page",
            status: "complete",
            detail: `Found ${directoryUrls.length} potential directory page(s)`,
          });
        }

        // If still no directory URLs, use search results directly
        if (directoryUrls.length === 0) {
          directoryUrls = searchResultsRaw.map((r) => r.url).slice(0, 3);
        }

        // ═══════════════════════════════════════════════════════════════════
        // PHASE 3+4: Fast scrape ALL URLs first, then TinyFish for gaps
        // ═══════════════════════════════════════════════════════════════════

        // Build list of all URLs to scrape: directory URLs + search results
        const allUrls = [...new Set([...directoryUrls, ...searchResultsRaw.map((r) => r.url)])].slice(0, 10);

        sendEvent(controller, {
          type: "phase",
          phase: 3,
          title: "Fast scanning all pages",
          status: "running",
          detail: `Scanning ${allUrls.length} pages via HTTP...`,
        });

        // Fast scrape all URLs in parallel
        const scrapePromises = allUrls.map(async (url, i) => {
          sendEvent(controller, { type: "session", id: i, url, status: "running" });
          try {
            const result = await quickScrape(url);

            // Extract emails and emit as contacts
            for (const email of result.emails) {
              if (!contacts.some((c) => c.email === email)) {
                const contact: Contact = {
                  name: "Unknown",
                  email,
                  role: criteria.target_role,
                  org: criteria.organization,
                  confidence: 0.7,
                  source: url,
                };
                contacts.push(contact);
                sendEvent(controller, {
                  type: "contact",
                  name: contact.name,
                  email: contact.email,
                  role: contact.role,
                  org: contact.org,
                  confidence: contact.confidence,
                  source: url,
                });
              }
            }

            sendEvent(controller, { type: "session", id: i, url, status: "complete", detail: `Found ${result.emails.length} email(s)` });
            return { url, emails: result.emails, contactPages: result.contactPages };
          } catch {
            sendEvent(controller, { type: "session", id: i, url, status: "error", detail: "Needs browser agent" });
            return { url, emails: [], contactPages: [], needsTinyFish: true };
          }
        });

        const scrapeResults = await Promise.all(scrapePromises);
        const emailsFoundFast = contacts.filter((c) => c.email).length;

        sendEvent(controller, {
          type: "phase",
          phase: 3,
          title: "Fast scanning all pages",
          status: "complete",
          detail: `Found ${emailsFoundFast} email(s) from fast scan`,
        });

        // Also scrape any contact pages found
        const contactPageUrls = [...new Set(scrapeResults.flatMap((r) => r.contactPages))].slice(0, 5);
        if (contactPageUrls.length > 0) {
          const contactScrapes = contactPageUrls.map(async (url) => {
            try {
              const result = await quickScrape(url);
              for (const email of result.emails) {
                if (!contacts.some((c) => c.email === email)) {
                  const contact: Contact = {
                    name: "Unknown",
                    email,
                    role: criteria.target_role,
                    org: criteria.organization,
                    confidence: 0.75,
                    source: url,
                  };
                  contacts.push(contact);
                  sendEvent(controller, {
                    type: "contact",
                    name: contact.name,
                    email,
                    role: contact.role,
                    org: contact.org,
                    confidence: 0.75,
                    source: url,
                  });
                }
              }
            } catch { /* skip */ }
          });
          await Promise.all(contactScrapes);
        }

        sendEvent(controller, { type: "targets", targets: allUrls.map((url) => ({ url, name: new URL(url).hostname })).slice(0, 10) });

        // TinyFish deep dive for URLs that failed fast scrape (bot-protected, JS-rendered)
        const failedUrls = scrapeResults.filter((r) => "needsTinyFish" in r && r.needsTinyFish).map((r) => r.url);
        const needsMore = contacts.filter((c) => c.email).length < criteria.quantity;

        if (failedUrls.length > 0 && needsMore) {
          sendEvent(controller, {
            type: "phase",
            phase: 4,
            title: "Deep scan with browser agents",
            status: "running",
            detail: `TinyFish scanning ${failedUrls.length} protected site(s)...`,
          });

          const tfPromises = failedUrls.slice(0, 5).map(async (url, i) => {
            try {
              const response = await runTinyFish(
                {
                  url,
                  goal: `Find email addresses and contact names on this page. Return JSON: {"contacts": [{"name": "Full Name", "email": "user@domain.com", "role": "Title"}]}. Return ONLY JSON.`,
                  browser_profile: autoBrowserProfile(url),
                },
                undefined,
                120_000
              );
              sessionCount++;

              const parsed = parseJsonFromResult(response.result) as Record<string, unknown> | null;
              if (parsed && Array.isArray(parsed.contacts)) {
                for (const entry of parsed.contacts as Array<{ name?: string; email?: string; role?: string }>) {
                  if (!entry.name) continue;
                  const contact: Contact = {
                    name: entry.name,
                    email: entry.email && entry.email.includes("@") ? entry.email : null,
                    role: entry.role || criteria.target_role,
                    org: criteria.organization,
                    confidence: entry.email ? 0.85 : 0.5,
                    source: url,
                  };

                  const existing = contacts.find((c) => c.name.toLowerCase() === contact.name.toLowerCase());
                  if (existing) {
                    if (contact.email && !existing.email) existing.email = contact.email;
                    if (contact.email) existing.confidence = Math.max(existing.confidence, contact.confidence);
                  } else {
                    contacts.push(contact);
                  }

                  sendEvent(controller, {
                    type: "contact",
                    name: contact.name,
                    email: contact.email,
                    role: contact.role,
                    org: contact.org,
                    confidence: contact.confidence,
                    source: url,
                  });
                }
              }

              sendEvent(controller, { type: "session", id: 100 + i, url, status: "complete" });
            } catch (err) {
              sendEvent(controller, { type: "session", id: 100 + i, url, status: "error", detail: err instanceof Error ? err.message : "Failed" });
            }
          });

          await Promise.allSettled(tfPromises);

          sendEvent(controller, {
            type: "phase",
            phase: 4,
            title: "Deep scan with browser agents",
            status: "complete",
            detail: `TinyFish scan complete`,
          });
        }

        // ═══════════════════════════════════════════════════════════════════
        // PHASE 5: Pattern Cracking
        // ═══════════════════════════════════════════════════════════════════

        const pattern = detectEmailPattern(contacts);

        if (pattern) {
          sendEvent(controller, {
            type: "pattern",
            domain: pattern.domain,
            format: pattern.format,
            samples: pattern.samples,
          });

          // Generate candidate emails for contacts missing emails
          for (const contact of contacts) {
            if (!contact.email && contact.name && contact.name !== "Unknown") {
              const candidate = generateCandidateEmail(contact.name, pattern);
              if (candidate) {
                contact.email = candidate;
                contact.confidence = 0.4; // lower confidence for generated emails
                patternGenerated++;

                sendEvent(controller, {
                  type: "contact",
                  name: contact.name,
                  email: candidate,
                  role: contact.role,
                  org: contact.org,
                  confidence: contact.confidence,
                  source: `pattern:${pattern.format}@${pattern.domain}`,
                });
              }
            }
          }
        }

        // ═══════════════════════════════════════════════════════════════════
        // FINAL: Compile Results
        // ═══════════════════════════════════════════════════════════════════

        // Deduplicate contacts by email (keep highest confidence)
        const deduped = new Map<string, Contact>();
        for (const contact of contacts) {
          const key = contact.email?.toLowerCase() || `name:${contact.name.toLowerCase()}`;
          const existing = deduped.get(key);
          if (!existing || contact.confidence > existing.confidence) {
            deduped.set(key, contact);
          }
        }

        const finalContacts = [...deduped.values()].sort((a, b) => b.confidence - a.confidence);

        sendEvent(controller, {
          type: "result",
          contacts: finalContacts,
          stats: {
            total_found: finalContacts.length,
            with_email: finalContacts.filter((c) => c.email !== null).length,
            pattern_generated: patternGenerated,
            total_sessions: sessionCount,
          },
        });
      } catch (err) {
        sendEvent(controller, {
          type: "error",
          message: err instanceof Error ? err.message : "An unexpected error occurred",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
