# NiftyLens: AI Equity Research Agent for Indian Stocks

## What this is
A deployed AI agent that researches NSE-listed companies. A user picks a stock and asks a question (for example "Is Titan expensive vs peers?" or "Why did Asian Paints' margins fall?"). The agent decides which tools to call, reads the results, calls more tools if needed, and writes a short research note in which every number is sourced and dated.

The owner (Ayush) is a finance student, not a developer. Explain what you're doing in plain English, keep the code simple and well commented, and tell him exactly what to check in the browser after each step.

## Core rule: the LLM never does maths or recalls numbers
- All financial numbers come from the database, filled by the Python pipeline.
- Python calculates every ratio, growth rate and valuation figure.
- The LLM only plans, picks tools, interprets results and writes.
- If a tool doesn't return a number, the agent says the data isn't available. It never estimates.

## Architecture
```
[Python data pipeline]  --writes-->  [Postgres (Neon)]  <--reads--  [Next.js API: agent + tools]  <--  [Next.js frontend]
 runs daily (GitHub Action)                                          Claude via Vercel AI SDK          on Vercel
 or locally on demand                                                streams steps to the UI
```
Why it's split this way: Yahoo Finance often blocks requests from cloud servers, so data is fetched by the pipeline and stored, never fetched live while a user waits. That also keeps the agent fast and the data auditable.

## Stack
- Frontend and API: Next.js (App Router, TypeScript), Tailwind CSS, deployed on Vercel
- Agent: Vercel AI SDK (`ai`, `@ai-sdk/anthropic`), model `claude-sonnet-5-6`, tool calling, max 8 steps, streamed
- Database: Neon Postgres (added through the Vercel Marketplace), accessed with `postgres` or `@neondatabase/serverless`
- Data pipeline: Python 3.11+, `yfinance`, `pandas`, `psycopg[binary]`
- Charts: Recharts
- Rate limiting: a simple per-IP counter in Postgres (10 runs per IP per day)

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
/pipeline               Python
  universe.py           Ticker list, sectors, hand-made peer groups
  fetch.py              Pulls data from yfinance
  compute.py            Ratios and valuation (pure functions, unit tested)
  load.py               Writes to Postgres
  run.py                Runs fetch -> compute -> load, logs to pipeline_runs
  tests/                Pytest checks for compute.py
/evals
  questions.json        15 to 30 questions with known answers
  run_evals.py          Calls the deployed API, scores the answers, writes /data/eval_results.json
/.github/workflows/pipeline.yml   Daily pipeline run
```

## Universe
Nifty 50 stocks, excluding banks, NBFCs and insurers (their accounts don't fit standard ratios). That leaves about 35 companies. Tickers use the `.NS` suffix for yfinance. Peer groups are hand-made in `universe.py`, 3 to 5 peers per company, and can include large caps outside the Nifty 50 where needed. Drop any ticker where yfinance returns incomplete data, and log why.

## Database schema
- `companies`: ticker (PK), name, sector, industry, peer_group (text[])
- `snapshots`: ticker, as_of (date), price, market_cap_cr, pe, pb, ev_ebitda, dividend_yield, high_52w, low_52w
- `financials`: ticker, fiscal_year, revenue_cr, ebitda_cr, ebit_cr, net_income_cr, total_assets_cr, current_liabilities_cr, total_equity_cr, total_debt_cr, cash_cr, cfo_cr, capex_cr, fcf_cr, shares_cr, source, fetched_at
- `ratios`: ticker, fiscal_year, ebitda_margin, net_margin, roe, roce, debt_to_equity, revenue_growth, pat_growth, fcf_margin, asset_turnover
- `valuation`: ticker, as_of, peer_median_pe, peer_p25_pe, peer_p75_pe, peer_median_ev_ebitda, fair_value_low, fair_value_mid, fair_value_high, method_note
- `agent_runs`: id, ticker, question, steps (jsonb), answer, tokens_in, tokens_out, latency_ms, ip_hash, created_at
- `pipeline_runs`: id, started_at, finished_at, status, tickers_ok, tickers_failed, notes

All money in ₹ crore. Ratios stored as decimals (0.185 = 18.5%).

## Formulas (in compute.py, unit tested)
- EBITDA margin = EBITDA / Revenue
- Net margin = Net income / Revenue
- ROE = Net income / Average total equity (current and previous year)
- ROCE = EBIT / (Total assets - Current liabilities)
- Debt to equity = Total debt / Total equity
- FCF = CFO - Capex; FCF margin = FCF / Revenue
- Growth = (This year / Last year) - 1
- Asset turnover = Revenue / Average total assets
- Valuation (relative): fair value per share from peer P/E (25th, median, 75th percentile) x company EPS, and from peer EV/EBITDA (same percentiles) x company EBITDA, minus net debt, divided by shares. Low, mid and high are the averages of the two methods. method_note explains this in one line.

## Agent tools
Each tool returns data plus `source` and `as_of` fields.
1. `search_company(query)`: find a ticker by name
2. `get_snapshot(ticker)`: price, market cap, multiples, 52-week range
3. `get_financials(ticker, years)`: up to 4 years of key line items
4. `get_ratios(ticker)`: ratio history
5. `compare_peers(ticker)`: latest ratios and multiples for the company and its peers, plus peer medians
6. `get_valuation_range(ticker)`: fair value range and method note
7. `get_price_history(ticker, period)`: for context and charts

## System prompt rules
- Use tools for every number. Never use numbers from memory.
- After each claim with a number, cite it as (Source: Yahoo Finance via yfinance, as of DATE).
- Say clearly when data is missing or looks odd.
- Never give buy, sell or hold calls, price targets or personal advice. Give a valuation range, the drivers, key risks and "what would change the view".
- Keep notes under 350 words, structured as: Summary, Key numbers, Analysis, Risks, What would change the view.
- Answer only about companies in the database. Decline other requests politely.

## Frontend
- Dark, clean, finance-terminal style, consistent with Ayush's portfolio (near-black background, one orange accent).
- Research page shows a live timeline of agent steps: tool name, inputs, a one-line result summary, and time taken. This transparency is the main thing recruiters should notice.
- Final note rendered as markdown, with charts for revenue, EBITDA margin and ROE over 4 years, and a peer comparison table.
- "Download as PDF" via print styles.
- A footer disclaimer on every page: "Educational project. Not investment advice."

## Safety and cost
- `ANTHROPIC_API_KEY` and `DATABASE_URL` are environment variables only. Never commit secrets. `.env*` is in `.gitignore`.
- Max 8 agent steps and a max output length per run.
- 10 runs per IP per day. Show a friendly message when the limit is hit.

## Definition of done (v1)
- [ ] Pipeline fills the DB for 30 or more companies, and the compute.py tests pass
- [ ] Spot checks: 3 companies' revenue and net income match their annual reports or Screener within 2%
- [ ] Agent answers a question using 2 or more tools, with citations
- [ ] Deployed on Vercel with a public URL
- [ ] Evals page shows the score on 15 or more questions
- [ ] README with architecture diagram, screenshots, setup steps and limitations

## Not in v1
PDF or concall reading, DCF, Excel export, user accounts, banks and NBFCs.
