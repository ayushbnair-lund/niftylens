# NiftyLens: AI Equity Research Agent for Indian Stocks

A deployed AI agent that researches NSE-listed companies. A user searches for a company and asks a question (for example "Is Titan expensive vs peers?" or "Why did Asian Paints' margins fall?"). The agent decides which tools to call, reads the results, calls more tools if needed, and writes a short research note in which every number is sourced and dated.

The owner (Ayush) is a finance student, not a developer. Explain what you're doing in plain English, keep the code simple and well commented, and tell him exactly what to check in the browser after each step.

## Core rule: the LLM never does maths or recalls numbers
- All financial numbers come from the database, filled by the Python pipeline.
- Python calculates every ratio, growth rate and valuation figure.
- The LLM only plans, picks tools, interprets results and writes.
- Code checks this before a note counts as finished. If a number isn't in the tool results, the AI rewrites the note once, then the backup model tries, then the visitor sees an error.
- If a tool doesn't return a number, the agent says the data isn't available. It never estimates.

## Coverage is never stated
- The site simply says "search for a company". Never show how many companies it covers, or the name of an index or list, on any page, in a note, or in the README. (The brand name NiftyLens is fine.)
- A company outside the coverage gets a graceful answer everywhere, from `notCovered` in `lib/format.ts`: "X isn't in our coverage yet. Try A, B or C instead." Never an error or an empty result. The agent says the same if asked mid-conversation.
- The list itself comes from NSE's official file in `pipeline/lists/`. A quality gate decides who is shown. See `pipeline/CLAUDE.md`.

## Where things live
Each area has its own `CLAUDE.md` with its files, rules and reasons. It loads when you open a file there.

| To change | Work in | Leave alone |
| --- | --- | --- |
| How a page looks or reads | that page's folder in `components/` | the rest |
| A page's address or layout | `app/` | `lib/agent`, `pipeline` |
| Figures a page reads from the database, or the Excel file | `lib/data/` | `lib/agent`, `pipeline` |
| What the agent looks up, says or refuses | `lib/agent/` | `components`, `pipeline` |
| Data sources, companies covered, formulas, database tables | `pipeline/` | `components` |
| Test questions and scoring | `evals/` | everything else |

## Making a change
1. Pick the area above and open only the files its guide names. Search before reading a whole file.
2. Changes that cross areas: a new figure goes `pipeline` (work it out, save it) → `lib/data` (read it) → `components` (show it). A new tool goes in `lib/agent/tools`, then `summary.ts`, then its name in `components/shared/AgentTimeline.tsx`.
3. Run `npm run check` (types, code style, and every test). Then look at the page at desktop and phone width.
4. Use one branch per change. Pushing `main` publishes the live site, so merge and push only when Ayush asks.
5. If a rule or formula changed, update that area's guide and the Methodology page. Keep this file short: it is read on every message.

## Architecture
```
[Python data pipeline]  --writes-->  [Postgres (Neon)]  <--reads--  [Next.js API: agent + tools]  <--  [Next.js frontend]
 prices daily, the rest weekly                                      Gemini via Vercel AI SDK          on Vercel
 (GitHub Action), or on demand                                       streams steps to the UI
```
Why it's split this way: Yahoo Finance often blocks requests from cloud servers, so data is fetched by the pipeline and stored, never fetched live while a user waits. That also keeps the agent fast and the data auditable.

## Stack
- No accounts. Interface: `cmdk` (command palette), `radix-ui` (menus, dialogs), `lucide-react` (icons), `motion` (animation), `d3-hierarchy` (lays out the market map). Front page only: `three` and `@react-three/fiber` (3D), `gsap` (scroll animation), `lenis` (smooth scrolling)
- Excel: `write-excel-file`
- Frontend and API: Next.js (App Router, TypeScript), Tailwind CSS, deployed on Vercel
- Agent: Vercel AI SDK (`ai`, `@ai-sdk/google`), model `gemini-3.5-flash-lite` with `gemini-4-hydrogen` as backup (Google's free tier, set in `lib/agent/model.ts`), tool calling, max 8 steps, streamed
- Database: Neon Postgres (added through the Vercel Marketplace), accessed with `postgres` or `@neondatabase/serverless`
- Data pipeline: Python 3.11+, `yfinance`, `pandas`, `psycopg[binary]`, `pypdf`
- Charts: Recharts
- Rate limiting: a simple per-IP counter in Postgres (10 new questions per IP per day, India time). Repeating a question about the same company on the same day reuses the saved answer and doesn't count

## Safety
- `GOOGLE_GENERATIVE_AI_API_KEY` and `DATABASE_URL` are environment variables only. Never commit secrets. `.env*` is in `.gitignore`.
- A footer disclaimer on every page: "Educational project. Not investment advice."

## Still not included
Live prices, news. What was built and when is in `docs/PROGRESS.md`.
