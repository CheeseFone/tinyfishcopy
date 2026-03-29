/**
 * Fast web search via direct HTTP — no browser automation needed.
 * Uses Brave Search which returns server-rendered HTML with results.
 */

export interface SearchResult {
  title: string;
  url: string;
  description: string;
}

/**
 * Search the web using Brave Search's HTML endpoint.
 * Much faster and more reliable than using TinyFish to navigate a search engine.
 */
export async function searchWeb(query: string, maxResults = 8): Promise<SearchResult[]> {
  const response = await fetch(
    `https://search.brave.com/search?q=${encodeURIComponent(query)}&source=web`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Brave Search failed: ${response.status}`);
  }

  const html = await response.text();
  return parseBraveHTML(html, maxResults);
}

function parseBraveHTML(html: string, maxResults: number): SearchResult[] {
  const results: SearchResult[] = [];

  // Brave renders results in <div class="snippet ..."> blocks with data-type="web"
  const blocks = html.split(/class="snippet\s+/);

  for (let i = 1; i < blocks.length && results.length < maxResults; i++) {
    const block = blocks[i];

    // Only process web results
    if (!block.slice(0, 200).includes('data-type="web"')) continue;

    // Extract URL from the <a> tag
    const urlMatch = block.match(/href="(https?:\/\/[^"]+)"[^>]*target="_self"/);
    if (!urlMatch) continue;
    const url = urlMatch[1];

    // Skip Brave's own assets
    if (/search\.brave\.com|imgs\.search\.brave|tiles\.search\.brave/.test(url)) continue;

    // Extract page title from snippet-title span
    const titleMatch = block.match(/snippet-title[^>]*>(.*?)</);
    const title = titleMatch
      ? titleMatch[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim()
      : "";

    // Extract description from content div (may be empty if client-rendered)
    const descMatch = block.match(/line-clamp-dynamic[^>]*>([\s\S]*?)<\/div>/);
    const description = descMatch
      ? descMatch[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()
      : "";

    results.push({ title, url, description });
  }

  return results;
}
