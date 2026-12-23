# NiftyLens UI Spec v2: from website to application

Read this together with CLAUDE.md. CLAUDE.md covers the data, agent and rules. This file covers the product experience. Where they conflict on UI, this file wins.

## Principles
1. Two worlds. The landing page (`/`) is the show: cinematic, animated, memorable. The app (`/app/*`) is the tool: fast, dense, calm, like Bloomberg, Linear or Perplexity. Keep the flash on the landing page and make the app clear and quick.
2. No login wall. Anyone can use the agent instantly. Remove or hide "Sign in". History is stored per browser (localStorage plus an anonymous id). Rate limits still apply.
3. The agent's thinking is the hero. Every surface should make it visible that a real agent is choosing tools, reading data and citing sources.
4. Real data everywhere. Every number on the landing page (ticker tape, stats, demo) comes from the database or a saved real run. No fake numbers.
5. No stated scope. The product presents itself as "search for a company". Never show how many companies are covered, or the name of an index or list, on any page. (The brand name NiftyLens is fine.) A company outside the coverage always gets a clear, friendly answer: "[Company] isn't in our coverage yet. Try [2-3 similar covered companies] instead."
6. Performance and accessibility. Landing page LCP under 2.5s, app interactions under 100ms. Respect `prefers-reduced-motion` with a static fallback for every animation. Full keyboard navigation.

## Visual language (shared)
- Near-black background (#080806), one yellow-gold accent (#FFC629), and green/red only for gains, losses and pass/fail.
- Display font: a bold grotesk. Body: Inter or similar. Numbers and tickers: a monospace such as JetBrains Mono or IBM Plex Mono, with tabular figures.
- Texture: subtle dithered or pixel-grid patterns and a terrain motif, from ayush-nair-portfolio.vercel.app. The colour is now NiftyLens's own gold.
- Motion: Framer Motion for UI and GSAP ScrollTrigger (or Framer scroll) for the landing page. Use Lenis smooth scroll on the landing page only.

---

## 1. Landing page `/`

### 1.1 Boot sequence (first visit only, skippable, max 1.8s)
A terminal-style loader: "Loading companies… Indexing filings… Agent ready." No counts. It dissolves into the hero. A sessionStorage flag skips it on repeat visits.

### 1.2 Hero (full viewport)
- Left: a large headline ("Equity research, done by an agent. Every number sourced."), a sub-line, a primary CTA "Launch the agent →" linking to `/app`, and a secondary CTA "Watch it think ↓".
- Right or background: a WebGL scene (react-three-fiber), a cloud of gold dust that forms a spinning ₹ coin and reacts to the cursor and clicks. The hero holds still while you scroll: the coin bursts and lands as mountains drawn from real share prices, and a live mini agent card rises over them, replaying a real saved run (tool calls ticking in).
- Bottom edge: an infinite ticker-tape marquee of the largest companies with price and day change from the DB.

### 1.3 "Ask anything" strip
A large fake-input bar with rotating example questions typed out character by character. Clicking it goes to `/app` with that question prefilled.

### 1.4 How it works (scroll-pinned, 4 stages)
The section pins while you scroll and an animated diagram builds stage by stage:
1. Pipeline: yfinance, filings and concalls flow in.
2. Database: numbers computed by tested Python and stored with sources.
3. Agent: it picks tools, and the tool names light up as it calls them.
4. Note: a research note assembles with citation tags popping in.
Each stage has one line of copy.

### 1.5 Watch it think (the centrepiece)
A full-width replay of a real complete run (for example Titan vs peers): the step timeline on the left and the note writing itself on the right, with citations linking to sources. Add play/pause and 1x/2x controls, and a "Run this live →" button that opens it in the app.

### 1.6 Proof
Animated count-up stat tiles: tools the agent can pick from, and last data refresh. No company count, and no eval score or number of test questions: those are on the Evals page only. Below them, a mini evals table preview linking to the full evals page.

### 1.7 What you get
Three to four feature cards with hover depth: sourced notes, peer valuation ranges, filing search with page citations, and a full methodology. Each card shows a small real UI snippet, not an icon.

### 1.8 Built by
A short credit: "Designed and built by Ayush Nair", with links to the portfolio, GitHub and LinkedIn, and one line on the stack.

### 1.9 Final CTA and footer
A big "Launch the agent" button. The footer has Methodology, Evals, GitHub and the disclaimer.

---

## 2. The app `/app/*`

### 2.1 App shell (all app pages)
- Left sidebar (collapsible, icons plus labels): New research, Dashboard, Companies, Compare, History, Evals, Methodology. A "Back to site" link sits at the bottom.
- Top bar: a command palette trigger ("Search or ask… ⌘K"), market status (open or closed, IST time), and data freshness ("Prices as of 23 Dec").
- Command palette (⌘K, cmdk): search companies, jump to pages, or type a question and press Enter to start a research run.
- Mobile: the sidebar becomes a bottom tab bar.

### 2.2 Dashboard `/app`
- Big centred ask bar ("Search or ask about a company") with company autocomplete chips. If the company isn't covered yet, it says so and offers similar ones as chips that keep the question.
- Suggested questions as cards, grouped (Valuation, Margins, Management commentary, Risks).
- Market map: a treemap of the largest companies grouped by sector, sized by market cap and coloured by day change. A toggle recolours by "valuation vs peers". Clicking a tile opens the company.
- Recent runs from this browser's history.

### 2.3 Research workspace `/app/research/[ticker]`, the core screen
Three panes on desktop:
- Left (narrow): company header (name, ticker, price, day change, sparkline), key stats (market cap, P/E, ROE, debt to equity), and "Open company profile".
- Centre: the conversation thread. The user's question appears, then the agent block:
  - A live step timeline streams in. Each step shows a tool icon, name, input in monospace, a one-line result, duration, and an expand chevron revealing the raw JSON returned. The active step shimmers. A header shows "Agent working · step 3 · 4.2s".
  - The note then streams in as markdown with numbered citation chips. Hovering a chip shows the source, as-of date and (for filings) a page number. Clicking it opens the Sources tab on the right, scrolled to that source.
  - Under the note: follow-up suggestions (three chips generated from context), copy, export PDF and share link.
  - Follow-up questions continue in the same thread, keeping context.
- Right (tabbed): Charts (revenue, EBITDA margin, ROE, FCF over 4 years), Peers (sortable table with the company highlighted and peer medians), Valuation (football-field chart of the fair value range by method against the current price), and Sources (every source used, with filing excerpts and page numbers).
- States: empty (prompt plus suggestions), streaming, error (retry, friendly copy), rate limit ("You've used 10 runs today. Come back tomorrow, or browse the companies and saved runs."), and "company not covered yet", with links to similar companies.

### 2.4 Company profile `/app/company/[ticker]`
A hero with price chart (1M, 6M, 1Y, 2Y toggles), then tabs: Overview (business, sector, key stats, data notes), Financials (4-year table with expand for line items), Ratios (charts), Peers, Valuation (football field), and Filings (list of indexed annual reports and concalls). A sticky "Ask the agent about [Company]" button opens a research run.

### 2.5 Companies / screener `/app/companies`
A dense, sortable, filterable table of all companies (sector, market cap, P/E, ROE, margins, growth, valuation vs peers), with column chooser, search, sector filter chips (without counts) and CSV export. The first rows show at once, the rest behind "Show more". Clicking a row opens the profile.

### 2.6 Compare `/app/compare?t=TITAN,TRENT`
Pick 2 to 4 companies. Show side-by-side stat columns with the best value highlighted, overlaid ratio charts, and "Ask the agent to compare these".

### 2.7 History `/app/history`
Past runs from this browser: question, company, date and duration. Click to reopen the full thread with steps. Allow deleting a run or clearing all.

### 2.8 Evals `/app/evals`
A big score ring, a pass-rate trend if there are multiple eval runs, and a filterable table (question, expected, agent answer, pass/fail, tools used). Clicking a row opens the full trace.

### 2.9 Methodology `/app/methodology`
An interactive architecture diagram (hover a node to explain it), the formulas table, data sources, refresh schedule, known limitations, and the agent's rules (no buy/sell calls, every number sourced).

---

## 3. Shared components to build
CommandPalette, TickerTape, AgentTimeline (live and replay modes), CitationChip with SourcePopover, StatTile with count-up, Sparkline, MarketTreemap, FootballFieldChart, PeerTable, CompanyAutocomplete, EmptyState, ErrorState, RateLimitState and Skeleton loaders (no spinners anywhere).

## 4. Suggested libraries
framer-motion, gsap (ScrollTrigger), lenis, @react-three/fiber with @react-three/drei, cmdk, recharts (or visx for the treemap and football field), react-markdown, lucide-react, and Radix primitives or shadcn/ui for accessible popovers, tabs and dialogs.

## 5. Build order
1. App shell, routing and command palette, with existing features moved under `/app`.
2. Research workspace (three panes, timeline, citations, right tabs).
3. Dashboard (ask bar and treemap) and company profile.
4. Companies, compare, history, evals and methodology.
5. Landing page: hero with WebGL, ticker tape, how-it-works scroll, replay, proof and CTA.
6. Polish pass: motion, reduced-motion fallbacks, mobile, Lighthouse.

After each stage: run the app, take screenshots of every page at desktop and mobile widths, check them yourself against this spec, fix the issues, then report to Ayush with what to click.
