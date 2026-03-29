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

## Mass Outreach: Trawl

Bulk discovery mode — submit a list of targets (companies, names, domains) and let the agent find contacts for all of them in parallel. "Trawl" as in trawling a wide net across the web.

## Demo Plan

Show the agent finding emails for 3-4 targets that Apollo/Hunter return nothing for:
1. A local small business with no LinkedIn presence
2. A freelancer with email only on their personal site's contact page
3. A business with email embedded in a JavaScript-rendered page
4. A person whose email is only findable by chaining across multiple sites

Show the reasoning chain in real-time — the user sees the agent thinking, navigating, and narrowing down to the right contact.
# Search Strategy

How the agent turns "Find 100 math teachers at TDSB" into a list of verified contacts.

---

## Why TinyFish — The Parallelism Advantage

A single TinyFish call is slow by design — it spins up a real cloud browser, loads the page, reasons about the content with AI, navigates interactively, and extracts structured data. One call can take 15-60 seconds. That's the wrong way to think about it.

The right way: **TinyFish is a fleet of AI browsers you can deploy simultaneously.**

Our product is built around mass outreach to everyday people — teachers, small business owners, freelancers, local professionals. These are contacts that don't exist in any database. Each one lives on a different website, behind a different page structure, often rendered with JavaScript, gated behind cookie banners, or buried three clicks deep in a staff directory. There's no API to call. There's no CSV to download. The only way to find them is to *browse the web like a human would* — except you need to do it for 50-100+ targets at once.

This is the exact workload TinyFish is built for:

**Sequential bottleneck (2-3 calls):** Find the organization → find the directory → build the target list. This is inherently sequential — each step depends on the previous one. Takes ~1-2 minutes.

**Parallel explosion (40-80+ concurrent calls):** Once we have the target list (50 school websites, 80 local businesses, etc.), we fan out *all of them simultaneously*. Each TinyFish session independently navigates its target site, handles whatever JS/popups/pagination it encounters, and streams back extracted contacts. 50 sites scraped in parallel finish in roughly the same wall-clock time as scraping 1.

**Why this matters for everyday contacts specifically:**
- **No two sites are the same.** A local bakery's WordPress contact page looks nothing like a school board's staff directory. Database scrapers can't handle this diversity. TinyFish's AI navigation handles each site on its own terms.
- **The long tail is the whole product.** Enterprise tools (Apollo, Hunter, ZoomInfo) index companies with LinkedIn presences and standardized websites. Our targets — the math teacher, the plumber, the freelance designer — are scattered across thousands of unique, small websites. The only way to reach them at scale is massively parallel browser automation.
- **Linear cost, constant time.** Finding 10 contacts and finding 100 contacts costs proportionally more in TinyFish credits, but takes roughly the same amount of time because the work fans out in parallel. This is what makes the product feel instant to the user despite the underlying complexity.

**Architecture implication:** The entire pipeline is designed as a funnel — narrow sequential steps to build the plan, then a wide parallel blast to execute it. The UI streams results from all parallel sessions simultaneously, so the user sees contacts appearing in real-time from dozens of sources at once.

---

## Two Discovery Modes

### Mode A: Direct Scrape

For small businesses, freelancers, and individuals where the email is likely published somewhere on the web.

```
Search org/person → Find website → Scan for emails → Done
```

Simple, fast, one or two TinyFish calls. The email is on a contact page, in a footer, in a social bio, or in a mailto link.

**When to use:** Small businesses, solo practitioners, freelancers, personal websites.

### Mode B: Pattern Cracking

For organizations (companies, school boards, government, agencies) where individual emails aren't published but follow an internal format.

```
Find org website → Navigate staff/team pages → Extract names + roles
→ Find ANY known email from the org → Reverse-engineer the format
→ Apply format to all discovered names → Verify
```

This is the core product. Multiple TinyFish calls, multi-step reasoning, pattern detection.

**When to use:** Companies, school boards, government agencies, universities — any org with multiple employees and a consistent email format.

---

## Pipeline Phases

### Phase 1: Query Understanding

Parse the user's input into structured search criteria.

**Input:** "Find 100 math teachers in the Toronto District School Board"

**Parsed output:**
```json
{
  "target_role": "math teacher",
  "organization": "Toronto District School Board",
  "region": "Toronto, ON",
  "quantity": 100,
  "org_type": "school_board"
}
```

The `org_type` determines which search strategy template to use (see Phase 2).

---

### Phase 2: Search Plan Generation

Based on the org type and criteria, the agent generates a prioritized plan of sources to explore.

#### Strategy Templates by Org Type

**School Board / Education:**
1. Find the board's official website
2. Find the school directory page (list of all schools)
3. For each school: navigate to staff/directory page → extract teachers by department
4. Harvest any published emails (individual or generic)
5. Check LinkedIn for "{role} at {organization}"
6. Check RateMyTeachers, school review sites for additional name mentions
7. Crack email pattern from harvested samples

**Corporate / Enterprise:**
1. Find company website
2. Navigate to About/Team/Leadership pages
3. Check LinkedIn for "{role} at {company}"
4. Find press releases, news mentions (often include PR contact emails)
5. Check GitHub commits (for tech companies — emails in git logs)
6. Check SEC filings, regulatory docs (for public companies)
7. Crack email pattern from harvested samples

**Government / Municipal:**
1. Find the department/agency website
2. Navigate to staff directory or organizational chart
3. Check public records / FOIA directories
4. Find published contact emails in press releases, council minutes
5. Crack email pattern from harvested samples

**Small Business / Local:**
1. Google Maps / Yelp listing → find website
2. Scan website: contact page, footer, about page
3. Check social media (Facebook, Instagram, Twitter bios)
4. Check business directories (Yellow Pages, industry-specific)
5. Direct email likely found — no pattern cracking needed

**The search plan is presented to the user for approval before execution.**

---

### Phase 3: Source Discovery

First TinyFish calls — find the starting points.

**Step 1: Find the organization's web presence**
```
TinyFish call:
  url: google.com
  goal: "Find the official website for Toronto District School Board"
  → returns: tdsb.on.ca
```

**Step 2: Find the directory/index page**
```
TinyFish call:
  url: tdsb.on.ca
  goal: "Find a list of all schools or a school directory page"
  → returns: tdsb.on.ca/find-your/school → list of 583 schools with URLs
```

**Step 3: Build the crawl queue**
From the directory, extract individual targets (school pages, department pages, staff listings). This becomes the queue for Phase 4.

---

### Phase 4: Parallel Extraction

Fan out TinyFish calls across the crawl queue. This is the most TinyFish-intensive phase.

**For each target in the queue:**
```
TinyFish call:
  url: [school website URL]
  goal: "Find the staff directory or list of teachers. Extract names,
         roles/departments, and any email addresses listed.
         Look for math department specifically."
```

**Handling common obstacles:**
- **Paginated directories:** Agent detects pagination, follows "Next" / "Load More"
- **JavaScript-rendered staff lists:** TinyFish handles this natively (real browser)
- **No staff page:** Flag for fallback (LinkedIn search in Phase 5)
- **Generic emails only (info@, office@):** Keep as fallback, continue to Phase 5
- **Site blocked / timeout:** Retry with stealth mode + proxy, or skip and note

**Output per target:** A list of raw extracted contacts:
```json
[
  { "name": "Jane Smith", "role": "Math Teacher", "org": "Bloor CI", "email": null },
  { "name": "Mike Chen", "role": "Math Dept Head", "org": "Bloor CI", "email": "m.chen@tdsb.on.ca" }
]
```

**Parallelism — this is where TinyFish earns its keep:**
- Fire all crawl queue targets as concurrent TinyFish sessions (up to concurrency limit, e.g. 20-50 simultaneous browsers)
- Each session runs independently — one slow/blocked site doesn't stall the others
- Results stream back to the UI as each session completes, so the contacts table fills in real-time from many sources at once
- Wall-clock time for 50 targets ≈ wall-clock time for 1 target (the slowest one)
- Failed sessions get queued for retry in Phase 7 without blocking the rest

---

### Phase 5: Email Pattern Cracking

The core intelligence. Turn discovered names into verified email addresses.

**Step 1: Harvest known emails**

Collect every email found during Phase 4 — individual emails, generic emails (info@, office@), press contacts, whatever is available.

Also run targeted searches for additional samples:
```
TinyFish call:
  url: google.com
  goal: "Find any email addresses from the domain tdsb.on.ca
         in press releases, news articles, or public documents"
```

**Step 2: Detect the email format**

From harvested samples, identify the pattern:

| Sample Found | Inferred Pattern |
|---|---|
| `m.chen@tdsb.on.ca` | `{first_initial}.{last}@tdsb.on.ca` |
| `jane.smith@tdsb.on.ca` | `{first}.{last}@tdsb.on.ca` |
| `jsmith@tdsb.on.ca` | `{first_initial}{last}@tdsb.on.ca` |

**Pattern detection logic:**
1. Collect all sample emails for the domain
2. For each sample, try to match against the known name (from staff page)
3. Test against common format templates:
   - `first.last@domain`
   - `firstlast@domain`
   - `first_last@domain`
   - `f.last@domain`
   - `flast@domain`
   - `first.l@domain`
   - `last.first@domain`
   - `lastf@domain`
4. Majority vote — the format that matches the most samples wins
5. Flag conflicts (org uses multiple formats — common in school boards with legacy accounts)

**Step 3: Generate candidate emails**

For each contact missing an email, apply the detected pattern:
```
Name: "Jane Smith" + Pattern: "{first_initial}.{last}@tdsb.on.ca"
→ Candidate: j.smith@tdsb.on.ca
```

**Edge cases to handle:**
- Hyphenated names (Mary-Jane → mj? mary-jane? maryjane?)
- Suffixes (Jr., III)
- Non-ASCII characters (accented names)
- Multiple formats detected → generate candidates for each, rank by frequency

---

### Phase 6: Verification

Validate generated email addresses.

**Methods (in order of reliability):**

1. **Syntax check** — is it a valid email format?
2. **MX record lookup** — does the domain accept email?
3. **SMTP handshake** — does the server accept the recipient? (unreliable for many servers — catch-all domains, anti-spam measures)
4. **Cross-reference** — does this email appear anywhere else on the web? (Google search for the exact email string)

**Confidence assignment based on verification results:**

| Scenario | Confidence |
|---|---|
| Email found directly on official page | High |
| Email found on multiple independent sources | High |
| Pattern-generated + SMTP verified + cross-referenced | High |
| Pattern-generated + SMTP verified, no cross-reference | Medium |
| Pattern-generated, SMTP inconclusive (catch-all domain) | Medium |
| Pattern-generated, no verification possible | Low |
| Single unverified source | Low |

---

### Phase 7: Gap Filling

If the target quantity isn't met (found 60/100), expand the search.

**Strategies in order:**
1. **Retry failed targets** — sites that timed out or blocked, try with different proxy/stealth settings
2. **Secondary sources** — LinkedIn search, professional directories, conference speaker lists
3. **Broaden criteria** — if "math teachers" at one school board isn't enough, suggest adjacent boards or related roles
4. **Report partial results** — tell the user "found 73/100, here's why the remaining 27 weren't findable" with specific reasons

---

## Data Flow Summary

```
User Query
    │
    ▼
┌──────────────────┐
│ Query Understanding│  Parse into structured criteria
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Search Plan       │  Generate strategy based on org type
│                   │  Present to user for approval
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Source Discovery   │  Find org website, directory pages
│ (TinyFish)        │  Build crawl queue
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Parallel          │  Fan out across targets
│ Extraction        │  Extract names, roles, any emails
│ (TinyFish ×N)     │  Stream results to UI
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Pattern Cracking  │  Harvest emails → detect format
│                   │  Generate candidates for missing emails
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Verification      │  MX lookup, SMTP check, cross-reference
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Gap Filling       │  Retry failures, try secondary sources
│ (if needed)       │  Broaden criteria or report partial
└────────┬─────────┘
         │
         ▼
    Results Table
```

---

## TinyFish Usage Estimate

For a query like "100 math teachers at TDSB":

| Phase | Calls | Sequential/Parallel | Wall-Clock Time |
|---|---|---|---|
| Source Discovery | 2-3 | Sequential (each depends on previous) | ~1-2 min |
| Parallel Extraction | 40-80 | **All parallel** (concurrent browser sessions) | ~30-60 sec |
| Email Harvesting | 3-5 | Parallel | ~20-30 sec |
| Gap Filling / Fallbacks | 10-20 | Parallel | ~30-60 sec |
| **Total** | **~55-108 calls** | | **~3-5 min total** |

Without parallelism, 55-108 sequential calls at ~30s each = 27-54 minutes. With parallel fan-out, the same work completes in 3-5 minutes. **The user gets 100 contacts in the time it would take to manually Google 2-3 of them.**

At $0.015/step (pay-as-you-go), a 100-contact search costs roughly $0.80-$1.60 in TinyFish credits. This enables aggressive pricing ($5-20 per search or $30/mo subscription).

---

## Key Design Decisions

1. **User approves the plan before execution** — prevents wasted credits on bad searches, shows intelligence, great demo moment
2. **Stream results as they arrive** — don't wait until all 100 are found. Show the table filling in real-time.
3. **Pattern cracking happens after bulk extraction** — gather as many name+email samples as possible first, then crack the pattern once with high confidence
4. **Graceful degradation** — if pattern cracking fails (no samples found, catch-all domain), fall back to reporting names without emails and explain why
5. **Transparency at every step** — every decision the agent makes is logged and visible in the pipeline view
# Product Features

## Product Summary

A batch contact discovery tool that finds outreach targets matching user-defined criteria by navigating the live web. Users describe who they're looking for, the agent fans out across websites to find them, and results land in a managed workspace for outreach tracking.

---

## 1. Search Input

The entry point. User describes the contacts they want to find.

**Natural language mode:**
> "Find 100 math teachers in the Toronto District School Board with their emails"

**Structured mode (optional):**
| Field | Example |
|---|---|
| Role / Title | Math Teacher |
| Organization | Toronto District School Board |
| Region | Toronto, ON |
| Quantity | 100 |
| Additional context | "Include department heads" |

**Behavior:**
- Accepts either free-text or structured input
- The system parses natural language into structured criteria before executing
- User can edit/refine the parsed criteria before kicking off the search

---

## 2. Pipeline View

Real-time visualization of the agent's work. This is the core UI differentiator — the user sees the agent thinking, not just waiting for results.

**What it shows:**
- Current agent status (searching, navigating, extracting, verifying)
- **Multiple active browser sessions** — shows which sites are being visited *right now*, in parallel (e.g., "Browsing 23 sites simultaneously")
- Reasoning decisions ("No emails on staff page — trying LinkedIn")
- Contacts streaming in as they're found — from many sources at once, not one at a time
- Progress indicator (e.g., 34/100 contacts found)
- Errors and retries ("Site blocked — switching to directory listing")
- Per-session status indicators (each parallel TinyFish call shows its own state: navigating / extracting / done / failed)

**Why it matters:**
- Builds trust — user sees how contacts were found, not magic
- **Parallelism is visible** — seeing 20+ browser sessions working simultaneously is the "wow" moment. It makes the product feel powerful, not slow. The user watches contacts pour in from dozens of sites at once.
- Demo hook — this is what makes the 2-minute video compelling. A wall of parallel agents navigating different websites simultaneously, with results streaming into a table in real-time.
- Debugging — if results are bad, user can see where the process went wrong

---

## 3. Results Table

Where found contacts live. Structured, sortable, actionable.

**Columns:**
| Column | Description |
|---|---|
| Name | Full name of the contact |
| Email | Discovered email address |
| Role / Title | Their position |
| Organization | Company, school, business, etc. |
| Confidence | Score (high / medium / low) based on source quality and verification |
| Sources | Where the email was found (with links) |
| Status | Outreach tracking status (see feature 5) |

**Behavior:**
- Contacts stream in during execution — table populates in real-time
- Duplicate detection — same person found from multiple sources gets merged, confidence increases
- Sortable and filterable by any column
- Click a contact to see full discovery details (which sites were checked, what was found where)
- User can reject/remove bad results
- User can trigger "find replacements" for rejected contacts

---

## 4. Campaigns

Organizational layer. Each search is a campaign — a saved project with its own results and outreach state.

**What a campaign contains:**
- Search criteria (the original query)
- Results table (the contacts found)
- Status summary (e.g., "87/100 found, 12 contacted, 3 replied")
- Timestamps (created, last run)

**Behavior:**
- Sidebar lists all campaigns
- User can re-run a campaign to find more contacts or refresh stale ones
- User can duplicate a campaign with modified criteria
- Campaigns persist across sessions

---

## 5. Outreach Tracking

Lightweight CRM per campaign. Tracks where each contact is in the outreach process.

**Statuses:**
- **New** — just discovered, not yet contacted
- **Contacted** — outreach sent
- **Replied** — got a response
- **Not Interested** — declined or unsubscribed
- **Bounced** — email invalid

**Behavior:**
- Status is manually set by the user (no email sending built in)
- Bulk status updates (select 20 contacts → mark as "Contacted")
- Filter results table by status
- Campaign summary shows status breakdown

---

## 6. Export

Get data out of the system.

**Formats:**
- CSV (primary)
- JSON (for developers/integrations)

**What's included:**
- All columns from the results table
- Optionally include discovery metadata (sources, confidence reasoning)
- Respects current filters (export only "New" contacts, only "High" confidence, etc.)

---

## Architecture: Funnel-Shaped Parallelism

The product is designed around a fundamental insight: **finding everyday people's contact info requires navigating many unique websites, but all those navigations are independent of each other.**

A math teacher's email might be on their school's staff page. A plumber's email is on their WordPress site's contact page. A freelance designer's is in their Instagram bio. None of these look alike, none have APIs, and none are in any database. The only way to find them is to browse each site — but there's no reason to browse them one at a time.

```
         ┌─────────────────┐
         │   User Query     │  "100 math teachers at TDSB"
         └────────┬────────┘
                  │
         SEQUENTIAL (narrow funnel — 2-3 calls, ~1-2 min)
                  │
         ┌────────▼────────┐
         │ Find org site    │  1 TinyFish call
         │ Find directory   │  1 TinyFish call
         │ Build target list│  Extract 50 school URLs
         └────────┬────────┘
                  │
         PARALLEL EXPLOSION (wide funnel — 50 concurrent calls, ~30-60 sec)
                  │
    ┌─────┬───────┼───────┬─────┐
    ▼     ▼       ▼       ▼     ▼
 School School  School  School School   ← 50 TinyFish browsers running simultaneously
   1     2       3       4    ...50      each navigating its own site independently
    │     │       │       │     │
    └─────┴───────┼───────┴─────┘
                  │
         RESULTS STREAM IN as each session completes
                  │
         ┌────────▼────────┐
         │ Pattern Crack    │  Local compute (fast, no TinyFish)
         │ Verify + Fill    │  Parallel TinyFish for gaps
         └─────────────────┘
```

**Why this works for everyday people specifically:**
- Database tools (Apollo, Hunter) only cover people who are already indexed — companies with LinkedIn pages, enterprises with public org charts. Our targets aren't in those databases.
- Each target lives on a different kind of website with different structure. AI browser navigation handles this diversity; traditional scrapers can't.
- The parallel fan-out means 100 contacts take the same wall-clock time as 5. This is what makes the product viable — without parallelism, the latency would kill the UX.

---

## User Flow Summary

```
┌─────────────┐
│ New Campaign │
└──────┬──────┘
       │
       ▼
┌─────────────────┐
│  Search Input    │  "100 math teachers in TDSB"
└──────┬──────────┘
       │
       ▼
┌─────────────────┐
│  Pipeline View   │  Agent searches, user watches in real-time
└──────┬──────────┘
       │
       ▼
┌─────────────────┐
│  Results Table   │  Contacts stream in with confidence scores
└──────┬──────────┘
       │
       ├──→ Refine (reject bad results, find replacements)
       ├──→ Export (CSV / JSON)
       └──→ Track Outreach (mark contacted / replied / etc.)
```

---

## Out of Scope (for hackathon)

- Email sending / outreach automation
- User accounts / auth
- Payment / billing
- Email verification via SMTP (deferred to search strategy doc)
- Integrations (CRM, Zapier, etc.)
# TinyFish Hackathon Brief

## Competition

- **What:** TinyFish $2M Pre-Accelerator Hackathon (HackerEarth)
- **Deadline:** Mar 29, 2026, 2:29 PM EDT
- **Participants:** 4,289 registered, teams of 1-4
- **Must use:** TinyFish Web Agent API as core infrastructure

## Submission Requirements

1. Working prototype using TinyFish Web Agent API
2. Raw 2-3 minute demo video of agent doing real work on live websites
3. Post demo on X/Twitter tagging @Tiny_fish
4. Submit on HackerEarth

## Judging Criteria

| Criteria | Weight | What They Want |
|---|---|---|
| Product & Technical Maturity | 50% | Works on real sites, not a toy. TinyFish is core infrastructure, not bolted on. Handles edge cases. Production-ready architecture. |
| Business Viability | 30% | Clear "why now" narrative. Solves a problem that costs real money. Could become a real business. |
| Market Signal & Public Proof | 20% | Compelling demo. Built in public. Can both build AND market. Evaluating you as a founder. |

## Instant Rejection Criteria

- Simple text summarizers or chatbots on databases
- Basic RAG apps without live web interaction
- Thin wrappers adding UI over an existing API
- Anything that can be built without a web agent navigating real websites

## Prizes

- **1st:** $2,500 + Golden Ticket
- **2nd:** $1,500 + Golden Ticket
- **3rd:** $1,000 + Golden Ticket
- **Golden Ticket:** Direct entry to Phase 2 (The Sprint) of TinyFish Accelerator, skipping the application queue

## What the Golden Ticket Gets You

- 2-week intensive sprint with full accelerator cohort
- Engineering support + API access from 15+ partners (Google for Startups, Vercel/v0, ElevenLabs, MongoDB, Composio, Dify, etc.)
- Weekly business mentorship
- Free TinyFish API keys
- Private Discord with TinyFish core team
- Advancement to Demo Day (April 2026) — pitch directly to Robin Vasan of Mango Capital ($2M seed pool, investor behind HashiCorp, Netlify, InfluxData)
- Funding decisions made on the spot

## Our Idea: Intelligent Email Discovery Agent

An AI-powered agent that finds contact emails for small businesses and individuals that existing tools (Apollo, Hunter.io, ZoomInfo) can't find, by actively navigating the web and reasoning about where to look.

### Why It Fits

- **Requires real browser navigation** — contact pages, social profiles, JS-rendered sites, pop-ups
- **Multi-step reasoning** — chains across Google, company sites, social media, directories
- **TinyFish is core** — the entire discovery flow depends on navigating live websites
- **Real business problem** — existing tools have 18-43% actual find rates; fail completely for small businesses

### Three-Layer Approach

1. **Fast extraction** — regex, mailto parsing, meta tags, WHOIS (cheap/fast, no browser needed)
2. **Intelligent navigation (TinyFish)** — browse JS-rendered pages, click through contact pages, follow social links, handle cookie walls
3. **AI reasoning** — orchestrate strategies, decide when generic email isn't good enough, chain across sources, rank by confidence

### Key Differentiators vs. Competitors (Clay/Claygent, Apollo, Hunter)

- **Small business / freelancer focus** — the segment where database tools return nothing
- **Single-query simplicity** — "Find X's email" vs. Clay's complex table workflows ($185+/mo)
- **Transparent reasoning chain** — shows the user exactly HOW the email was found, step by step
- **Real-time discovery** — no stale database (37% of emails change annually)
- **Accessible price point** — individual users at $0-30/mo vs. enterprise pricing

### "Why Now" Narrative

AI web agents just became reliable enough (TinyFish scores 90% on Mind2Web benchmark) to navigate real websites autonomously. For the first time, real-time email discovery is cheaper and more accurate than maintaining a massive contact database. Every database-first tool is fighting 37% annual data decay. We skip the database entirely.

## Tech Stack

- **Frontend:** Next.js (App Router)
- **AI Orchestration:** Vercel AI SDK (agent with tool calling)
- **Web Navigation:** TinyFish Web Agent API
- **Fast Scraping:** Custom tools (regex, mailto parsing, SMTP verification)
- **UI:** shadcn/ui + AI Elements (real-time reasoning chain display)

## Demo Plan

Show the agent finding emails for 3-4 targets that Apollo/Hunter return nothing for:
1. A local small business with no LinkedIn presence
2. A freelancer with email only on their personal site's contact page
3. A business with email on a JavaScript-rendered page
4. A person whose email requires chaining across multiple sites

Show the reasoning chain in real-time — the user sees the agent thinking, navigating, and narrowing down to the right contact.
