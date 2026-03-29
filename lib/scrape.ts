/**
 * Fast scraping via direct HTTP fetch — Layer 1 (no browser needed).
 * Extracts emails, contact page links, and social links from static HTML.
 * Falls back to TinyFish only when this fails (JS-rendered pages, etc.)
 */

export interface ScrapeResult {
  url: string;
  emails: string[];
  contactPages: string[];
  socialLinks: string[];
  people: Array<{ name: string; title?: string }>;
  rawHtml: string;
}

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const JUNK_EMAILS = [
  "example.com", "sentry.io", "webpack", "wixpress.com",
  ".png", ".jpg", ".gif", ".svg", ".css", ".js", ".webp", ".avif", ".ico",
  ".woff", ".woff2", ".ttf", ".eot", ".map",
  "noreply", "no-reply", "schema.org", "@2x.", "@3x.",
  "placeholder", "test@", "email@",
];

export function extractEmails(text: string): string[] {
  const matches = text.match(EMAIL_RE) || [];
  return [...new Set(matches)].filter(
    (e) => !JUNK_EMAILS.some((j) => e.toLowerCase().includes(j))
  );
}

export function isGenericEmail(email: string): boolean {
  return /^(info|contact|hello|support|admin|sales|team|office|noreply|no-reply|webmaster|mail|media|press|marketing|hr|help|orders?|myorder|billing|careers|jobs|feedback|inquir|general|service)@/i.test(email);
}

export function scoreEmail(email: string, sourceReliability: number): number {
  let score = sourceReliability;
  if (isGenericEmail(email)) score -= 0.3;
  if (email.includes("noreply") || email.includes("no-reply")) score -= 0.4;
  return Math.round(Math.max(0.1, Math.min(1.0, score)) * 100) / 100;
}

/**
 * Quick HTTP fetch + HTML parse. Works for most static websites.
 * Returns in <5 seconds vs 30-60s for TinyFish.
 */
export async function quickScrape(url: string): Promise<ScrapeResult> {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Fetch failed: ${response.status}`);
  }

  const html = await response.text();

  // Detect bot-protection pages (Cloudflare, etc.) — means we need TinyFish STEALTH
  if (
    html.includes("cf-challenge") ||
    html.includes("challenge-platform") ||
    html.includes("Just a moment...") ||
    (html.length < 5000 && html.includes("Checking your browser"))
  ) {
    throw new Error("BOT_PROTECTED");
  }

  // Extract emails from page HTML
  const emails = extractEmails(html);

  // Also extract from mailto: links specifically
  const mailtoMatches = html.match(/mailto:([^"'\s?]+)/gi) || [];
  for (const m of mailtoMatches) {
    const email = m.replace(/^mailto:/i, "").split("?")[0];
    if (email.includes("@") && !emails.includes(email)) {
      emails.push(email);
    }
  }

  // Extract contact/about/team page links
  const contactPages: string[] = [];
  const linkRegex = /<a[^>]*href=["']([^"']+)["'][^>]*>/gi;
  let linkMatch;
  const baseUrl = new URL(url);
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const href = linkMatch[1];
    const lowerHref = href.toLowerCase();
    const lowerAnchor = linkMatch[0].toLowerCase();
    if (
      lowerHref.includes("contact") || lowerHref.includes("about") ||
      lowerHref.includes("team") || lowerHref.includes("staff") ||
      lowerHref.includes("get-in-touch") || lowerHref.includes("get_in_touch") ||
      lowerHref.includes("reach-us") || lowerHref.includes("inquir") ||
      lowerAnchor.includes("contact") || lowerAnchor.includes("about us") ||
      lowerAnchor.includes("get in touch") || lowerAnchor.includes("reach us")
    ) {
      let fullUrl = href;
      if (href.startsWith("//")) {
        fullUrl = `${baseUrl.protocol}${href}`;
      } else if (href.startsWith("/")) {
        fullUrl = `${baseUrl.protocol}//${baseUrl.host}${href}`;
      } else if (!href.startsWith("http")) {
        continue;
      }
      if (!contactPages.includes(fullUrl)) {
        contactPages.push(fullUrl);
      }
    }
  }

  // Extract social media links
  const socialLinks: string[] = [];
  const socialPatterns = [
    /https?:\/\/(www\.)?(facebook|fb)\.com\/[^\s"'<>]+/gi,
    /https?:\/\/(www\.)?twitter\.com\/[^\s"'<>]+/gi,
    /https?:\/\/(www\.)?x\.com\/[^\s"'<>]+/gi,
    /https?:\/\/(www\.)?linkedin\.com\/[^\s"'<>]+/gi,
    /https?:\/\/(www\.)?instagram\.com\/[^\s"'<>]+/gi,
    /https?:\/\/(www\.)?github\.com\/[^\s"'<>]+/gi,
  ];
  for (const pat of socialPatterns) {
    const matches = html.match(pat) || [];
    for (const m of matches) {
      const cleaned = m.replace(/["'>].*/, "");
      if (!socialLinks.includes(cleaned)) {
        socialLinks.push(cleaned);
      }
    }
  }

  return {
    url,
    emails,
    contactPages: contactPages.slice(0, 5),
    socialLinks: socialLinks.slice(0, 5),
    people: [], // Not reliably extractable from raw HTML
    rawHtml: html,
  };
}
