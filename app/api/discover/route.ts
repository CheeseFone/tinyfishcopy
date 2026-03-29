import { runTinyFish, parseJsonFromResult } from "@/lib/tinyfish";
import { BrowserProfile } from "@tiny-fish/sdk";

export const maxDuration = 300;

interface DiscoveryStep {
  type: "step";
  step: number;
  title: string;
  description: string;
  status: "running" | "complete" | "error";
  data?: unknown;
}

interface DiscoveryFinding {
  type: "finding";
  email: string;
  name?: string;
  title?: string;
  confidence: number;
  source: string;
  context?: string;
}

interface DiscoveryResult {
  type: "result";
  findings: DiscoveryFinding[];
  query: string;
  totalSteps: number;
  reasoning: string[];
}

type DiscoveryEvent = DiscoveryStep | DiscoveryFinding | DiscoveryResult | { type: "error"; message: string };

function sendEvent(controller: ReadableStreamDefaultController, event: DiscoveryEvent) {
  const encoder = new TextEncoder();
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
}

function extractEmails(text: string): string[] {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(emailRegex) || [];
  return [...new Set(matches)].filter(
    (e) =>
      !e.endsWith(".png") &&
      !e.endsWith(".jpg") &&
      !e.endsWith(".gif") &&
      !e.endsWith(".svg") &&
      !e.includes("example.com") &&
      !e.includes("sentry.io") &&
      !e.includes("webpack")
  );
}

function scoreEmail(email: string, sourceReliability: number): number {
  let score = sourceReliability;
  if (/^(info|contact|hello|support|admin|sales|team)@/i.test(email)) score -= 0.3;
  if (email.includes("noreply") || email.includes("no-reply")) score -= 0.4;
  return Math.max(0.1, Math.min(1.0, score));
}

function isGenericEmail(email: string): boolean {
  return /^(info|contact|hello|support|admin|sales|team|noreply|no-reply)@/i.test(email);
}

interface SearchResult {
  title: string;
  url: string;
  description: string;
}

export async function POST(request: Request) {
  const { query } = await request.json();

  if (!query || typeof query !== "string") {
    return Response.json({ error: "Query is required" }, { status: 400 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const findings: DiscoveryFinding[] = [];
      const reasoning: string[] = [];
      let stepCount = 0;

      const emitStep = (title: string, description: string, status: "running" | "complete" | "error", data?: unknown) => {
        if (status === "running") stepCount++;
        const step = status === "running" ? stepCount : stepCount;
        sendEvent(controller, { type: "step", step, title, description, status, data });
        if (status !== "running") return;
        reasoning.push(description);
      };

      const addFinding = (email: string, source: string, reliability: number, opts?: { name?: string; title?: string; context?: string }) => {
        if (findings.some((f) => f.email === email)) return;
        const finding: DiscoveryFinding = {
          type: "finding",
          email,
          confidence: scoreEmail(email, reliability),
          source,
          context: opts?.context || (isGenericEmail(email) ? "Generic business email" : "Found on website"),
          name: opts?.name,
          title: opts?.title,
        };
        findings.push(finding);
        sendEvent(controller, finding);
      };

      try {
        // ── Step 1: Web Search (must be first) ──
        emitStep("Searching the web", `Searching for "${query}"...`, "running");

        let searchResults: SearchResult[] = [];
        try {
          const searchResponse = await runTinyFish({
            url: `https://duckduckgo.com/?q=${encodeURIComponent(query + " contact email")}`,
            goal: `Look at the search results on this page. Return the top 5 organic search results as a JSON array: [{"title": "...", "url": "...", "description": "..."}]. Only return the JSON array.`,
            browser_profile: BrowserProfile.LITE,
          });

          const parsed = parseJsonFromResult(searchResponse.result);
          if (Array.isArray(parsed)) {
            searchResults = parsed as SearchResult[];
          } else if (parsed && typeof parsed === "object" && "results" in (parsed as Record<string, unknown>)) {
            searchResults = (parsed as Record<string, unknown>).results as SearchResult[];
          }

          emitStep("Searching the web", `Found ${searchResults.length} results`, "complete",
            searchResults.map((r) => ({ title: r.title, url: r.url }))
          );
        } catch (err) {
          emitStep("Searching the web", `Search failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
        }

        // Fallback to Bing if DuckDuckGo fails
        if (searchResults.length === 0) {
          emitStep("Retrying search", "Trying Bing as fallback...", "running");
          try {
            const retryResponse = await runTinyFish({
              url: `https://www.bing.com/search?q=${encodeURIComponent(query + " contact email")}`,
              goal: `Look at the search results. Return the top 5 organic results as JSON array: [{"title": "...", "url": "...", "description": "..."}]. Only return the JSON array.`,
              browser_profile: BrowserProfile.STEALTH,
            });
            const parsed = parseJsonFromResult(retryResponse.result);
            if (Array.isArray(parsed)) searchResults = parsed as SearchResult[];
            emitStep("Retrying search", `Found ${searchResults.length} results on retry`, "complete");
          } catch {
            emitStep("Retrying search", "Retry also failed", "error");
          }
        }

        if (searchResults.length === 0) {
          sendEvent(controller, { type: "result", findings: [], query, totalSteps: stepCount, reasoning });
          controller.close();
          return;
        }

        // ── Step 2: Fan out — scan top 3 sites IN PARALLEL ──
        const sitesToScan = searchResults.slice(0, 3);
        for (const site of sitesToScan) {
          emitStep(`Scanning ${new URL(site.url).hostname}`, `Navigating to ${site.url}...`, "running");
        }

        const scanPromises = sitesToScan.map(async (site, i) => {
          try {
            const response = await runTinyFish({
              url: site.url,
              goal: `Find all contact information on this website. Look for:
1. Email addresses (mailto: links, text with @ symbols)
2. Links to Contact, About, Team pages (return full URLs)
3. Social media profile links (Facebook, Twitter/X, LinkedIn, Instagram)
4. Names and titles of people (owners, founders, managers)

Return as JSON: {
  "emails": [{"email": "...", "context": "where found"}],
  "contact_pages": ["full_url1"],
  "social_links": ["full_url1"],
  "people": [{"name": "...", "title": "..."}]
}
Only return JSON.`,
              browser_profile: BrowserProfile.LITE,
            });

            const parsed = parseJsonFromResult(response.result) as Record<string, unknown> | null;
            const result = {
              url: site.url,
              title: site.title,
              emails: [] as string[],
              contactPages: [] as string[],
              socialLinks: [] as string[],
              people: [] as Array<{ name: string; title?: string }>,
              isPrimary: i === 0,
            };

            if (parsed) {
              if (Array.isArray(parsed.emails)) {
                result.emails = parsed.emails.map((e: { email?: string } | string) =>
                  typeof e === "string" ? e : e.email || ""
                ).filter(Boolean);
              }
              if (Array.isArray(parsed.contact_pages)) result.contactPages = parsed.contact_pages as string[];
              if (Array.isArray(parsed.social_links)) result.socialLinks = parsed.social_links as string[];
              if (Array.isArray(parsed.people)) result.people = parsed.people as Array<{ name: string; title?: string }>;
            }

            // Also extract from raw result text
            if (response.result) {
              const raw = extractEmails(JSON.stringify(response.result));
              result.emails = [...new Set([...result.emails, ...raw])];
            }

            emitStep(`Scanning ${new URL(site.url).hostname}`,
              `Found ${result.emails.length} email(s), ${result.people.length} name(s)`, "complete",
              { emails: result.emails, people: result.people }
            );

            // Emit findings immediately
            for (const email of result.emails) {
              const reliability = result.isPrimary ? 0.8 : 0.65;
              const person = !isGenericEmail(email) && result.people.length > 0 ? result.people[0] : undefined;
              addFinding(email, site.url, reliability, {
                name: person?.name,
                title: person?.title,
                context: result.isPrimary ? "Found on primary website" : `Found on ${site.title}`,
              });
            }

            return result;
          } catch (err) {
            emitStep(`Scanning ${new URL(site.url).hostname}`,
              `Failed: ${err instanceof Error ? err.message : "Unknown"}`, "error");
            return null;
          }
        });

        const scanResults = await Promise.all(scanPromises);
        const primaryResult = scanResults[0];

        // ── Step 3: Deep dive — contact pages + social media IN PARALLEL ──
        const hasPersonalEmail = findings.some((f) => f.confidence > 0.6 && !isGenericEmail(f.email));

        if (!hasPersonalEmail && primaryResult) {
          const deepDivePromises: Promise<void>[] = [];

          // Contact page scan
          if (primaryResult.contactPages.length > 0) {
            const contactUrl = primaryResult.contactPages[0];
            const fullUrl = contactUrl.startsWith("http") ? contactUrl : `${primaryResult.url}${contactUrl}`;

            emitStep("Deep dive: contact page", `Checking ${fullUrl}...`, "running");
            deepDivePromises.push(
              runTinyFish({
                url: fullUrl,
                goal: `Find all email addresses and names of people on this page. Look for personal emails, staff listings, owner info.
Return as JSON: { "emails": [{"email": "...", "name": "...", "title": "...", "context": "..."}] }
Only return JSON.`,
                browser_profile: BrowserProfile.LITE,
              }).then((response) => {
                const parsed = parseJsonFromResult(response.result) as Record<string, unknown> | null;
                if (parsed && Array.isArray(parsed.emails)) {
                  for (const entry of parsed.emails) {
                    const e = entry as { email?: string; name?: string; title?: string; context?: string };
                    if (e.email) addFinding(e.email, fullUrl, 0.85, { name: e.name, title: e.title, context: e.context || "Found on contact page" });
                  }
                }
                if (response.result) {
                  for (const email of extractEmails(JSON.stringify(response.result))) {
                    addFinding(email, fullUrl, 0.8, { context: "Extracted from contact page" });
                  }
                }
                emitStep("Deep dive: contact page", `Done — ${findings.length} total emails`, "complete");
              }).catch((err) => {
                emitStep("Deep dive: contact page", `Failed: ${err instanceof Error ? err.message : "Unknown"}`, "error");
              })
            );
          }

          // Social media scan
          if (primaryResult.socialLinks.length > 0) {
            const socialUrl = primaryResult.socialLinks[0];
            emitStep("Deep dive: social media", `Checking ${socialUrl}...`, "running");
            deepDivePromises.push(
              runTinyFish({
                url: socialUrl,
                goal: `Find email addresses or contact info in the bio, about section, or info section.
Return as JSON: { "emails": ["email1"], "website_links": ["url1"] }
Only return JSON.`,
                browser_profile: BrowserProfile.STEALTH,
              }).then((response) => {
                const parsed = parseJsonFromResult(response.result) as Record<string, unknown> | null;
                if (parsed && Array.isArray(parsed.emails)) {
                  for (const email of parsed.emails) {
                    const emailStr = typeof email === "string" ? email : (email as { email?: string }).email || "";
                    if (emailStr) {
                      const person = primaryResult.people.length > 0 ? primaryResult.people[0] : undefined;
                      addFinding(emailStr, socialUrl, 0.8, {
                        name: person?.name,
                        title: person?.title,
                        context: "Found on social media profile",
                      });
                    }
                  }
                }
                emitStep("Deep dive: social media", `Done — ${findings.length} total emails`, "complete");
              }).catch((err) => {
                emitStep("Deep dive: social media", `Failed: ${err instanceof Error ? err.message : "Unknown"}`, "error");
              })
            );
          }

          if (deepDivePromises.length > 0) {
            await Promise.all(deepDivePromises);
          }
        }

        // ── Final: compile results ──
        findings.sort((a, b) => b.confidence - a.confidence);

        sendEvent(controller, {
          type: "result",
          findings,
          query,
          totalSteps: stepCount,
          reasoning,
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
