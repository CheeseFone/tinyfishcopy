import { runTinyFish, parseJsonFromResult, autoBrowserProfile } from "@/lib/tinyfish";
import { searchWeb, type SearchResult } from "@/lib/search";
import { quickScrape, extractEmails, isGenericEmail, scoreEmail } from "@/lib/scrape";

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
        sendEvent(controller, { type: "step", step: stepCount, title, description, status, data });
        if (status === "running") reasoning.push(description);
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

      const makeProgress = (stepTitle: string) => (purpose: string) => {
        sendEvent(controller, {
          type: "step",
          step: stepCount,
          title: stepTitle,
          description: `Agent: ${purpose}`,
          status: "running",
        });
      };

      try {
        // ═══════════════════════════════════════════════════════════════════
        // LAYER 0: Web Search (fast HTTP, ~1-2s)
        // ═══════════════════════════════════════════════════════════════════
        emitStep("Searching the web", `Searching for "${query}"...`, "running");

        let searchResults: SearchResult[] = [];
        try {
          // Search for the query as-is first (finds actual business website)
          // then also search with "email" to find contact-specific pages
          const [mainResults, emailResults] = await Promise.all([
            searchWeb(query, 5).catch(() => [] as SearchResult[]),
            searchWeb(query + " email", 3).catch(() => [] as SearchResult[]),
          ]);

          // Merge and deduplicate, preferring main results
          const seen = new Set<string>();
          for (const r of [...mainResults, ...emailResults]) {
            if (!seen.has(r.url)) {
              seen.add(r.url);
              searchResults.push(r);
            }
          }
          searchResults = searchResults.slice(0, 6);

          emitStep("Searching the web", `Found ${searchResults.length} results`, "complete",
            searchResults.map((r) => ({ title: r.title, url: r.url }))
          );
        } catch (err) {
          emitStep("Searching the web", `Search failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
        }

        if (searchResults.length === 0) {
          sendEvent(controller, { type: "result", findings: [], query, totalSteps: stepCount, reasoning });
          return;
        }

        // ═══════════════════════════════════════════════════════════════════
        // LAYER 1: Fast scrape via HTTP fetch (~2-5s per site)
        // Most emails are findable from raw HTML — no browser needed.
        // ═══════════════════════════════════════════════════════════════════
        // Prioritize: actual business websites first, then third-party listings
        const thirdParty = ["tripadvisor", "yelp.com", "yellowpages", "bbb.org", "rocketreach", "contactout", "pissedconsumer", "facebook.com", "linkedin.com"];
        const sorted = [...searchResults].sort((a, b) => {
          const aIsThirdParty = thirdParty.some((d) => a.url.includes(d));
          const bIsThirdParty = thirdParty.some((d) => b.url.includes(d));
          if (aIsThirdParty && !bIsThirdParty) return 1;
          if (!aIsThirdParty && bIsThirdParty) return -1;
          return 0;
        });
        const sitesToScan = sorted.slice(0, 5);
        emitStep("Fast scanning sites", `Scanning ${sitesToScan.length} sites via HTTP...`, "running");

        let allContactPages: string[] = [];
        let allSocialLinks: string[] = [];

        const scrapePromises = sitesToScan.map(async (site, i) => {
          try {
            const result = await quickScrape(site.url);

            for (const email of result.emails) {
              const reliability = i === 0 ? 0.8 : 0.65;
              addFinding(email, site.url, reliability, {
                context: i === 0 ? "Found on primary website" : `Found on ${site.title || new URL(site.url).hostname}`,
              });
            }

            allContactPages.push(...result.contactPages);
            allSocialLinks.push(...result.socialLinks);

            return result;
          } catch {
            return null;
          }
        });

        const scrapeResults = await Promise.all(scrapePromises);
        const successfulScrapes = scrapeResults.filter(Boolean).length;
        emitStep("Fast scanning sites",
          `Scanned ${successfulScrapes}/${sitesToScan.length} sites — found ${findings.length} email(s)`, "complete",
          { emails: findings.map((f) => f.email), contactPages: allContactPages.slice(0, 3) }
        );

        // ═══════════════════════════════════════════════════════════════════
        // LAYER 1.5: Fast scrape contact pages found in Layer 1 (~2-5s)
        // ═══════════════════════════════════════════════════════════════════
        const hasPersonalEmail = findings.some((f) => f.confidence > 0.6 && !isGenericEmail(f.email));

        if (!hasPersonalEmail && allContactPages.length > 0) {
          const contactUrls = [...new Set(allContactPages)].slice(0, 2);
          emitStep("Checking contact pages", `Found ${contactUrls.length} contact page(s)...`, "running");

          const contactPromises = contactUrls.map(async (url) => {
            try {
              const result = await quickScrape(url);
              for (const email of result.emails) {
                addFinding(email, url, 0.85, { context: "Found on contact page" });
              }
              // Pick up any deeper contact/social links
              allSocialLinks.push(...result.socialLinks);
              return result;
            } catch {
              return null;
            }
          });

          await Promise.all(contactPromises);
          emitStep("Checking contact pages", `${findings.length} email(s) after contact pages`, "complete");
        }

        // ═══════════════════════════════════════════════════════════════════
        // LAYER 2: TinyFish deep dive (only if Layer 1 didn't find enough)
        // Used for JS-rendered pages, social media, popup-gated content.
        // ═══════════════════════════════════════════════════════════════════
        const hasGoodEmail = findings.some((f) => !isGenericEmail(f.email) && f.confidence > 0.5);

        if (!hasGoodEmail) {
          const deepDivePromises: Promise<void>[] = [];
          const deepDiveDomains = new Set<string>(); // prevent duplicate TinyFish calls to same domain

          // Pick the best URL for TinyFish deep dive — prefer the actual business site
          // over third-party listings (Yelp, Facebook, etc.)
          const thirdPartyDomains = ["facebook.com", "yelp.com", "tripadvisor", "yellowpages", "bbb.org", "rocketreach.co", "contactout.com", "linkedin.com", "pissedconsumer.com"];
          const primaryUrl = searchResults.find(
            (r) => !thirdPartyDomains.some((d) => r.url.includes(d))
          )?.url ?? searchResults[0].url;

          const primaryHost = new URL(primaryUrl).hostname;
          deepDiveDomains.add(primaryHost);

          emitStep("Deep scan with browser agent", `TinyFish navigating ${primaryHost}...`, "running");
          deepDivePromises.push(
            runTinyFish(
              {
                url: primaryUrl,
                goal: `Find email addresses on this page. Return JSON: {"emails": ["email@example.com"]}`,
                browser_profile: autoBrowserProfile(primaryUrl),
              },
              makeProgress("Deep scan with browser agent"),
              180_000
            ).then((response) => {
              const parsed = parseJsonFromResult(response.result) as Record<string, unknown> | null;
              if (parsed && Array.isArray(parsed.emails)) {
                for (const email of parsed.emails) {
                  const emailStr = typeof email === "string" ? email : (email as { email?: string }).email || "";
                  if (emailStr) addFinding(emailStr, primaryUrl, 0.8, { context: "Found by browser agent" });
                }
              }
              if (response.result) {
                for (const email of extractEmails(JSON.stringify(response.result))) {
                  addFinding(email, primaryUrl, 0.7, { context: "Extracted by browser agent" });
                }
              }
              emitStep("Deep scan with browser agent", `Done — ${findings.length} total emails`, "complete");
            }).catch((err) => {
              emitStep("Deep scan with browser agent", `Failed: ${err instanceof Error ? err.message : "Unknown"}`, "error");
            })
          );

          // Try social media with TinyFish — but only if it's a different domain
          if (allSocialLinks.length > 0) {
            const socialUrl = allSocialLinks.find((u) => {
              try { return !deepDiveDomains.has(new URL(u).hostname); } catch { return false; }
            });

            if (socialUrl) {
              const socialHost = new URL(socialUrl).hostname;
              deepDiveDomains.add(socialHost);

              emitStep("Checking social media", `Agent navigating ${socialHost}...`, "running");
              deepDivePromises.push(
                runTinyFish(
                  {
                    url: socialUrl,
                    goal: `Find email addresses in the bio or about section. Return JSON: {"emails": ["email@example.com"]}`,
                    browser_profile: autoBrowserProfile(socialUrl),
                  },
                  makeProgress("Checking social media"),
                  180_000
                ).then((response) => {
                  const parsed = parseJsonFromResult(response.result) as Record<string, unknown> | null;
                  if (parsed && Array.isArray(parsed.emails)) {
                    for (const email of parsed.emails) {
                      const emailStr = typeof email === "string" ? email : (email as { email?: string }).email || "";
                      if (emailStr) addFinding(emailStr, socialUrl, 0.8, { context: "Found on social media profile" });
                    }
                  }
                  emitStep("Checking social media", `Done — ${findings.length} total emails`, "complete");
                }).catch((err) => {
                  emitStep("Checking social media", `Failed: ${err instanceof Error ? err.message : "Unknown"}`, "error");
                })
              );
            }
          }

          if (deepDivePromises.length > 0) {
            await Promise.all(deepDivePromises);
          }
        }

        // ═══════════════════════════════════════════════════════════════════
        // FINAL: Compile results
        // ═══════════════════════════════════════════════════════════════════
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
