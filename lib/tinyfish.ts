import { TinyFish, BrowserProfile, type AgentRunParams, type CompleteEvent, type ProgressEvent } from "@tiny-fish/sdk";

let _client: TinyFish | null = null;

function getClient(): TinyFish {
  if (!_client) {
    const apiKey = process.env.TINYFISH_API_KEY;
    if (!apiKey) throw new Error("TINYFISH_API_KEY is not set");
    _client = new TinyFish({ apiKey });
  }
  return _client;
}

export interface TinyFishResult {
  run_id: string | null;
  status: string;
  result: Record<string, unknown> | null;
  error: string | null;
}

/**
 * Sites that need STEALTH profile (anti-bot protection, login walls).
 * Social media, job boards, and commonly Cloudflare-protected sites.
 */
const STEALTH_DOMAINS = [
  "facebook.com", "fb.com",
  "linkedin.com",
  "instagram.com",
  "twitter.com", "x.com",
  "tiktok.com",
  "indeed.com",
  "glassdoor.com",
  "zillow.com",
  "yelp.com",
];

/**
 * Auto-detect the right browser profile for a URL.
 * Uses STEALTH for social media and bot-protected sites, LITE otherwise.
 */
export function autoBrowserProfile(url: string): BrowserProfile {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (STEALTH_DOMAINS.some((d) => host.includes(d))) {
      return BrowserProfile.STEALTH;
    }
  } catch {
    // invalid URL, default to LITE
  }
  return BrowserProfile.LITE;
}

/**
 * Always uses streaming internally for progress visibility and reliability.
 * onProgress fires with each PROGRESS event purpose string.
 * timeoutMs defaults to 180s — TinyFish says simple tasks are 3-10s, complex 30-60s.
 * Some sites (social media, large directories) can take 60-120s.
 */
export async function runTinyFish(
  params: AgentRunParams,
  onProgress?: (purpose: string) => void,
  timeoutMs = 180_000
): Promise<TinyFishResult> {
  const client = getClient();

  // Always use streaming for reliability + progress visibility
  const stream = await client.agent.stream(params);
  let result: TinyFishResult | null = null;
  let cancelled = false;

  // Timeout race — properly closes stream on timeout
  const timer = setTimeout(() => {
    cancelled = true;
    stream.close().catch(() => {});
  }, timeoutMs);

  try {
    for await (const event of stream) {
      if (cancelled) break;
      if (event.type === "PROGRESS" && onProgress) {
        onProgress((event as ProgressEvent).purpose);
      }
      if (event.type === "COMPLETE") {
        const complete = event as CompleteEvent;
        result = {
          run_id: complete.run_id,
          status: complete.status,
          result: complete.result,
          error: complete.error?.message ?? null,
        };
      }
    }
  } finally {
    clearTimeout(timer);
  }

  if (cancelled) {
    throw new Error(`TinyFish call timed out after ${timeoutMs / 1000}s`);
  }

  if (!result) throw new Error("Stream ended without COMPLETE event");
  const r = result as TinyFishResult;
  if (r.error) throw new Error(r.error);
  return r;
}

export function parseJsonFromResult(result: Record<string, unknown> | string | null): unknown {
  if (!result) return null;
  if (typeof result === "object") {
    // SDK sometimes nests the actual result inside a "result" key
    if ("result" in result && Object.keys(result).length === 1) {
      return result.result;
    }
    return result;
  }

  // Try direct JSON parse
  try {
    return JSON.parse(result);
  } catch {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = result.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch {
        // Fall through
      }
    }

    // Try to find JSON object/array in the text
    const objMatch = result.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[1]);
      } catch {
        // Fall through
      }
    }

    return result;
  }
}
