# Vision: Intelligent Email Discovery Agent

## Hackathon

TinyFish $2M Pre-Accelerator Hackathon on HackerEarth. Build applications that do real work on the web using the TinyFish Web Agent API.

## The Problem

Finding contact emails for small businesses and lesser-known individuals is surprisingly hard. Existing tools (Apollo, Hunter.io, ZoomInfo) rely on pre-indexed databases and simple pattern matching — they work great for enterprise contacts at big companies but fail for:

- Small businesses (local shops, freelancers, agencies)
- People without LinkedIn profiles or large social presence
- Non-English websites
- Contacts buried in unusual places (PDF footers, JavaScript-rendered pages, image text, social media bios)
- Businesses that use contact forms instead of listing emails

There's a gap between "easily findable" contacts (Apollo handles these) and "requires a human to dig around the web" contacts (nobody handles these well).

## The Solution

An **intelligent email discovery agent** that combines AI reasoning with multi-step web navigation to find contact information that existing tools can't.

Unlike traditional scrapers that pattern-match or query a static database, this agent actively *thinks* about where to look, navigates real websites, and chains together multiple strategies to find the right contact.

## How It Works

### Two-Mode Approach

**1. Fast Extraction (Tool Calling / Scripts)**
- Parse `mailto:` links from HTML source
- Extract emails via regex from page content
- Check meta tags, schema.org markup
- Scan social media profile bios
- WHOIS lookups

**2. Intelligent Navigation (TinyFish Web Agent)**
- Navigate dynamic, JavaScript-rendered websites
- Handle "Contact Us" pages, team directories, about pages
- Follow links across a company's web presence (site → social → directories)
- Read content behind cookie walls, pop-ups, load-more buttons

**3. Reasoning Layer (AI)**
- Decide which strategy to use based on what's found so far
- Found `info@company.com`? That's generic — keep looking for a personal contact
- No email on site? Try Facebook, Twitter, GitHub, LinkedIn
- Found a name but no email? Generate patterns and verify via SMTP
- Rank multiple results by confidence

### Example Flow

```
Input: "Find the email for the owner of Joe's Pizza in Brooklyn"

Agent reasoning:
  1. Google "Joe's Pizza Brooklyn" → find website
  2. Scan homepage source for mailto: links → found info@joespizza.com (generic)
  3. Navigate to /about page (TinyFish) → found "Joe Doe, Owner"
  4. No personal email listed. Check linked Facebook page (TinyFish) → found email in bio
  5. Cross-reference: joe@joespizza.com pattern → SMTP verify → valid

Output:
  {
    name: "Joe Doe",
    title: "Owner",
    email: "joe@joespizza.com",
    confidence: 0.92,
    sources: ["joespizza.com/about", "facebook.com/joespizza"],
    reasoning: ["Generic email found first", "Owner name found on about page", "Personal email confirmed via Facebook"]
  }
```

## Tech Stack

- **Frontend**: Next.js (App Router)
- **AI Orchestration**: Vercel AI SDK (Agent class with tool calling)
- **Web Navigation**: TinyFish Web Agent API (for dynamic site navigation)
- **Fast Scraping**: Custom tools (regex extraction, mailto parsing, SMTP verification)
- **UI**: shadcn/ui + AI Elements (for showing agent reasoning chain in real-time)

## Key Differentiators

1. **Intelligence over database** — doesn't rely on a pre-built contact database; discovers contacts in real-time
2. **Multi-step reasoning** — chains together multiple strategies; doesn't give up after one failed approach
3. **Small business focus** — targets the segment where Apollo/Hunter fail
4. **Transparent reasoning** — shows the user exactly how it found each contact and why it's confident
5. **Live web interaction** — navigates real websites in real-time, adapts to any site layout

## Demo Plan

Show the agent finding emails for 3-4 targets that Apollo/Hunter return nothing for:
1. A local small business with no LinkedIn presence
2. A freelancer with email only on their personal site's contact page
3. A business with email embedded in a JavaScript-rendered page
4. A person whose email is only findable by chaining across multiple sites

Show the reasoning chain in real-time — the user sees the agent thinking, navigating, and narrowing down to the right contact.
