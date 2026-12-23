# NiftyLens: AI Equity Research Agent for Indian Stocks

## What this is
A deployed AI agent that researches NSE-listed companies. A user picks a stock and asks a question (for example "Is Titan expensive vs peers?" or "Why did Asian Paints' margins fall?"). The agent decides which tools to call, reads the results, calls more tools if needed, and writes a short research note in which every number is sourced and dated.

The owner (Ayush) is a finance student, not a developer. Explain what you're doing in plain English, keep the code simple and well commented, and tell him exactly what to check in the browser after each step.

## Core rule: the LLM never does maths or recalls numbers
- All financial numbers come from the database, filled by the Python pipeline.
- Python calculates every ratio, growth rate and valuation figure.
- The LLM only plans, picks tools, interprets results and writes.
- Code checks this before a note counts as finished. If a number isn't in the tool results, the AI rewrites the note once, then the backup model tries, then the visitor sees an error.
- If a tool doesn't return a number, the agent says the data isn't available. It never estimates.

## Architecture
```
[Python data pipeline]  --writes-->  [Postgres (Neon)]  <--reads--  [Next.js API: agent + tools]  <--  [Next.js frontend]
 runs daily (GitHub Action)                                          Gemini via Vercel AI SDK          on Vercel
 or locally on demand                                                streams steps to the UI
```
Why it's split this way: Yahoo Finance often blocks requests from cloud servers, so data is fetched by the pipeline and stored, never fetched live while a user waits. That also keeps the agent fast and the data auditable.

## Stack
- Frontend and API: Next.js (App Router, TypeScript), Tailwind CSS, deployed on Vercel
- Agent: Vercel AI SDK (`ai`, `@ai-sdk/google`), model `gemini-3.5-flash-lite` with `gemini-4-hydrogen` as backup (Google's free tier, set in `lib/model.ts`), tool calling, max 8 steps, streamed
- Database: Neon Postgres (added through the Vercel Marketplace), accessed with `postgres` or `@neondatabase/serverless`
- Data pipeline: Python 3.11+, `yfinance`, `pandas`, `psycopg[binary]`
- Charts: Recharts
- Rate limiting: a simple per-IP counter in Postgres (3 new questions per IP per day, India time). Repeating a question about the same company on the same day reuses the saved answer and doesn't count

## Folder layout
```
/app                    Next.js pages and API routes
  /page.tsx             Home: stock search, example questions
  /research/[ticker]    Research page: question box, live agent steps, final note, charts
  /methodology          How it works: architecture, formulas, data sources, limitations
  /evals                Test results table, read from /data/eval_results.json
  /api/agent/route.ts   Agent endpoint (streaming)
  /api/companies        List of companies for search
/lib
  /tools.ts             Tool definitions (zod schemas) that read from the DB
  /db.ts                DB client
  /prompt.ts            System prompt
  /model.ts             Which AI model the agent uses
  /check.ts             Safety check: every number in a note must be in the tool results. Tests: npm test
/pipeline               Python
  universe.py           Ticker list, sectors, hand-made peer groups, hand-written cautions
  fetch.py              Pulls data from yfinance
  compute.py            Ratios and valuation (pure functions, unit tested)
  load.py               Writes to Postgres
  run.py                Runs fetch -> compute and prints results. --save also loads to Postgres and logs to
                        pipeline_runs. --show TITAN prints one company in full
  tests/                Pytest checks for compute.py and the gap filling in fetch.py
/evals
  questions.json        24 questions, including ones the agent should refuse or can't answer
  run_evals.py          Asks the deployed site, scores the answers, writes /data/eval_results.json. Right answers are
                        looked up in the database, not typed in. Skips the daily limit with a code made from the
                        database password. --site tests another address, --only asks just some questions
  tests/                Pytest checks for the scoring itself
/.github/workflows/pipeline.yml   Updates the data at about 6:47 pm India time, Monday to Friday. Can also be started by hand
```

## Universe
Nifty 50 stocks (NSE list, December 2026), excluding the 11 banks, NBFCs and insurers (their accounts don't fit standard ratios). That leaves 39 companies. BSE Ltd stays in because it is an exchange. Tickers use the `.NS` suffix for yfinance. Peer groups are hand-made in `universe.py`, 3 to 5 peers per company, and can include companies outside the Nifty 50 where needed. These 67 extra peers are stored too, with an empty `peer_group`, but users can't research them.

Drop any ticker where yfinance returns incomplete data, and log why. A company needs a complete latest year and at least 3 complete years. As of December 2026 only Nestle India is dropped (its FY2026 accounts are mostly blank on Yahoo). It returns automatically if Yahoo fills the gap.

Yahoo sends some GitHub machines data with gaps, always for the same few companies. Two gaps are filled, both checked against all 106 companies: a missing share count comes from Yahoo's share-count history (within 0.1%), and a blank cash total is the sum of its two parts, but only if that sum matches in the company's other years. If more than 3 of the 106 companies are still missing, nothing is saved and the site keeps the last good data, because missing peers would shift medians and fair values.

Fair values are switched off, with the reason in `method_note`, for companies with no fair Indian peers: IndiGo (no other listed airline with data) and Tata Motors Passenger Vehicles (mostly Jaguar Land Rover).

## Database schema
- `companies`: ticker (PK), name, sector, industry, peer_group (text[], empty for extra peers), notes (text[], data warnings the agent should mention)
- `snapshots`: ticker, as_of (date), price, market_cap_cr, pe, pb, ev_ebitda, dividend_yield, high_52w, low_52w
- `financials`: ticker, fiscal_year, revenue_cr, ebitda_cr, ebit_cr, net_income_cr, total_assets_cr, current_liabilities_cr, total_equity_cr, total_debt_cr, cash_cr, cfo_cr, capex_cr, fcf_cr, shares_cr, source, fetched_at
- `ratios`: ticker, fiscal_year, ebitda_margin, net_margin, roe, roce, debt_to_equity, revenue_growth, pat_growth, fcf_margin, asset_turnover
- `valuation`: ticker, as_of, peer_median_pe, peer_p25_pe, peer_p75_pe, peer_median_ev_ebitda, fair_value_low, fair_value_mid, fair_value_high, method_note
- `price_history`: ticker, date, close. Daily closes for 5 years, for researchable companies only, fully refreshed each run. Adjusted for splits and bonus issues, but not for dividends or demergers
- `agent_runs`: id, ticker, question, steps (jsonb), answer, tokens_in, tokens_out, latency_ms, ip_hash (scrambled, never the real address), is_example (the saved example notes), created_at
- `pipeline_runs`: id, started_at, finished_at, status, tickers_ok, tickers_failed, notes

All money in ₹ crore. Ratios stored as decimals (0.185 = 18.5%).

## Formulas (in compute.py, unit tested)
- EBITDA = EBIT + Depreciation (Yahoo has no EBITDA line). Includes other income, so margins are higher than Screener's OPM
- EBITDA margin = EBITDA / Revenue
- Net margin = Net income / Revenue
- ROE = Net income / Average total equity (current and previous year)
- ROCE = EBIT / (Total assets - Current liabilities)
- Debt to equity = Total debt / Total equity
- FCF = CFO - Capex; FCF margin = FCF / Revenue
- Growth = (This year / Last year) - 1
- Asset turnover = Revenue / Average total assets
- Valuation (relative): fair value per share from peer P/E (25th, median, 75th percentile) x company EPS, and from peer EV/EBITDA (same percentiles) x company EBITDA, minus net debt, divided by shares. Low, mid and high are the averages of the two methods. If only one method works, use that one. method_note explains this in one line.

Choices behind these formulas:
- Total equity excludes minority interest, to match net income (which is after minority interest).
- Cash includes short-term investments. Net debt = Total debt - Cash. EV = Market cap + Net debt.
- P/E uses EPS from the last four quarters. EV/EBITDA uses the last full year, because many companies have no quarterly depreciation on Yahoo. P/B uses year-end equity.
- Per-share values use today's share count, so bonus issues don't distort them.
- One-off gains: ratios use reported profit. For P/E and EV/EBITDA only, if profit is more than 25% above Yahoo's figure without one-off items, use the figure without them. Add a note either way.
- A ratio is None when its divisor is zero or negative (no P/E for a loss, no growth from a loss). The first year has no growth, ROE or asset turnover.
- Peer percentiles need at least 3 peers with a usable multiple.
- Infosys's accounts are in US dollars on Yahoo and are converted: average rate for the year for revenue, profit and cash flow, year-end rate for balances. The `source` field says so.
- If Yahoo has no Total Revenue (Asian Paints), use Operating Revenue and add a note.

## Agent tools
Each tool returns data plus `source` and `as_of` fields. Numbers are returned as finished text ("37.1%", "₹87,584 crore") so the LLM has nothing to convert. Missing values say "not available". Yearly figures state their direction ("down from ₹9,368 crore"), because the LLM once wrote "rise" for a fall. Simple comparisons (peer medians, "2.6% above", price change over a period) are done in the tool code, never by the LLM. The peer comparison, valuation and price history tools only work for researchable companies.
1. `search_company(query)`: find a ticker by name. Also returns the company's `notes`
2. `get_snapshot(ticker)`: price, market cap, multiples, 52-week range
3. `get_financials(ticker, years)`: up to 4 years of key line items
4. `get_ratios(ticker)`: ratio history
5. `compare_peers(ticker)`: latest ratios and multiples for the company and its peers, plus peer medians
6. `get_valuation_range(ticker)`: fair value range and method note
7. `get_price_history(ticker, period)`: daily closes from `price_history`, for context and charts

## System prompt rules
- Use tools for every number. Never use numbers from memory.
- After each claim with a number, cite it as (Source: Yahoo Finance via yfinance, as of DATE).
- Say clearly when data is missing or looks odd. Mention any of the company's `notes` that affect the answer.
- The tools show what changed, not why. Never state outside causes (competition, raw material prices) as facts. Any such idea goes in one sentence marked as not verified by this data.
- Never give buy, sell or hold calls, price targets or personal advice. Give a valuation range, the drivers, key risks and "what would change the view".
- Keep notes under 350 words (the prompt asks for 280, to leave room), structured as: Summary, Key numbers, Analysis, Risks, What would change the view.
- Answer only about companies in the database. Decline other requests politely.

## Frontend
- Dark, clean, finance-terminal style, consistent with Ayush's portfolio (near-black background, one orange accent).
- Research page shows a live timeline of agent steps: tool name, inputs, a one-line result summary, and time taken. This transparency is the main thing recruiters should notice.
- Final note rendered as markdown, with charts for revenue, EBITDA margin and ROE over 4 years, and a peer comparison table.
- "Download as PDF" via print styles.
- A footer disclaimer on every page: "Educational project. Not investment advice."

## Safety and cost
- `GOOGLE_GENERATIVE_AI_API_KEY` and `DATABASE_URL` are environment variables only. Never commit secrets. `.env*` is in `.gitignore`.
- Max 8 agent steps and a max output length per run.
- 3 new questions per IP per day. Show a friendly message when the limit is hit. Failed runs don't count.
- Visitors in the EEA, UK and Switzerland see only the saved example notes, because Google's free-tier terms don't allow serving them. Vercel's country header tells us.

## Definition of done (v1)
- [x] Pipeline fills the DB for 30 or more companies, and the compute.py tests pass
- [x] Spot checks: 3 companies' revenue and net income match their annual reports or Screener within 2% (23 of 24 figures on 23 December 2026. Asian Paints' FY2023 net income is 2.1% lower, because Screener includes minority interest)
- [x] Agent answers a question using 2 or more tools, with citations
- [x] Deployed on Vercel with a public URL
- [x] Evals page shows the score on 15 or more questions
- [x] README with architecture diagram, screenshots, setup steps and limitations

## Not in v1
PDF or concall reading, DCF, Excel export, user accounts, banks and NBFCs.
