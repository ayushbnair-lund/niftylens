# The data pipeline (Python)

Fetches the data, works out every ratio and valuation, and fills the database. It shares no code with the website: the database tables are the only link between them. Rename or remove a column only after checking who reads it in `lib/`.

```
  universe.py           Ticker list, sectors, hand-made peer groups, hand-written cautions
  fetch.py              Pulls data from yfinance
  compute.py            Ratios and valuation (pure functions, unit tested)
  dcf.py                Discounted cash flow, with every assumption at the top
  documents.py          Reads earnings calls and annual reports (PDFs) into Postgres. --save, --only TITAN
  load.py               Writes to Postgres. Holds every table definition
  run.py                Runs fetch -> compute and prints results. --save also loads to Postgres and logs to
                        pipeline_runs. --show TITAN prints one company in full
  tests/                Pytest checks for compute.py, dcf.py, documents.py and the gap filling in fetch.py
```

Schedules, in `.github/workflows/`:
- `pipeline.yml`: Updates the data at about 6:47 pm India time, Monday to Friday. Can also be started by hand
- `documents.yml`: Looks for new company documents on Sunday mornings

## Universe
Nifty 50 stocks (NSE list, December 2026), except HDFC Life and SBI Life (insurers are valued on embedded value, which Yahoo doesn't have), Jio Financial (its interest income on Yahoo is wrong) and HDFC Bank (Yahoo's accounts for it don't match the Indian ones: equity is 39% higher for FY2026, probably from its US filings. Not used as a peer either). That leaves 46 companies, 7 of them banks or NBFCs ("lenders"), which get their own ratios. BSE Ltd counts as an ordinary company because it is an exchange. Tickers use the `.NS` suffix for yfinance. Peer groups are hand-made in `universe.py`, 3 to 5 peers per company, and can include companies outside the Nifty 50 where needed. These 77 extra peers are stored too, with an empty `peer_group`, but users can't research them.

Drop any ticker where yfinance returns incomplete data, and log why. A company needs a complete latest year and at least 3 complete years. As of December 2026 only Nestle India is dropped (its FY2026 accounts are mostly blank on Yahoo). It returns automatically if Yahoo fills the gap.

Yahoo sends some GitHub machines data with gaps, always for the same few companies. Two gaps are filled, both checked against the 106 companies covered at the time: a missing share count comes from Yahoo's share-count history (within 0.1%), and a blank cash total is the sum of its two parts, but only if that sum matches in the company's other years. If more than 3 of the 123 companies are still missing, nothing is saved and the site keeps the last good data, because missing peers would shift medians and fair values.

Fair values are switched off, with the reason in `method_note`, for companies with no fair Indian peers: IndiGo (no other listed airline with data) and Tata Motors Passenger Vehicles (mostly Jaguar Land Rover) and Bajaj Finserv (a holding company for lending and insurance).

There is no DCF for lenders, companies that own a lender (Bajaj Auto, Grasim, L&T, M&M), BSE (holds brokers' money), Tata Motors PV (demerger), or any company that earns under 5% on its capital or is worth less than its debt. `method_note` gives the reason.

Company documents: links come from each company's public Screener page, read slowly (6 seconds apart). Some companies' sites refuse automatic downloads (Apollo Hospitals) or have dead links, so those documents are missing. Don't work around a refusal.

## Database schema
- `companies`: ticker (PK), name, sector, industry, kind ('company' or 'lender'), peer_group (text[], empty for extra peers), notes (text[], data warnings the agent should mention), about (Yahoo's description of the business)
- `snapshots`: ticker, as_of (date), price, market_cap_cr, pe, pb, ev_ebitda, dividend_yield, high_52w, low_52w
- `financials`: ticker, fiscal_year, revenue_cr, ebitda_cr, ebit_cr, net_income_cr, total_assets_cr, current_liabilities_cr, total_equity_cr, total_debt_cr, cash_cr, cfo_cr, capex_cr, fcf_cr, shares_cr, source, fetched_at. Lenders fill nii_cr (net interest income), interest_income_cr and loans_cr instead of the revenue and cash flow columns
- `ratios`: ticker, fiscal_year, ebitda_margin, net_margin, roe, roce, debt_to_equity, revenue_growth, pat_growth, fcf_margin, asset_turnover. Lenders fill nim, roa, equity_to_assets, nii_growth, loan_growth, roe and pat_growth
- `valuation`: ticker, as_of, peer_median_pe, peer_p25_pe, peer_p75_pe, peer_median_ev_ebitda, peer_median_pb (lenders), fair_value_low, fair_value_mid, fair_value_high, by_method (jsonb, the range from each method on its own), method_note
- `price_history`: ticker, date, close. Daily closes for 5 years, for researchable companies only, fully refreshed each run. Adjusted for splits and bonus issues, but not for dividends or demergers
- `dcf`: ticker, as_of, every input, value_low/mid/high, growth_in_price (the growth today's price needs), years (jsonb, the forecast), grid (jsonb), method_note
- `documents`: id, ticker, kind ('concall' or 'annual_report'), title, doc_date, url, pages. `document_pieces`: document_id, page, text (about a third of a page each). The last 4 calls and the latest annual report, up to its auditor's report. Pages that are mostly tables are left out
- `agent_runs`: id, ticker, question, steps (jsonb), answer, tokens_in, tokens_out, latency_ms, ip_hash (scrambled, never the real address), is_example (the saved example notes), follows (the run a follow-up question came after), created_at. `steps` includes what each tool returned. That part is deleted after 30 days, except for examples
- `pipeline_runs`: id, started_at, finished_at, status, tickers_ok, tickers_failed, notes

All money in ₹ crore. Ratios stored as decimals (0.185 = 18.5%).

## Formulas (in `compute.py`, unit tested)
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
- Lenders: net interest margin = Net interest income / Average total assets (lower than banks quote, which use interest-earning assets). ROA = Net income / Average total assets. Fair value averages peer P/E and peer P/B. P/B uses the newest quarter's equity, because lenders raise money often. If Yahoo has fewer than 4 quarters, P/E uses Yahoo's own EPS, with a note.
- DCF: cash flow = operating profit after tax x (1 - growth / return on new investment), so growth is paid for out of profit. New investment earns the return on capital, or the discount rate if that is higher (otherwise Reliance would come out at 3% of its price). Not past free cash flow: that counts today's spending on growth for ever, and gave absurd values (Titan at 3% of its price). Growth = past revenue growth, kept within 3% to 15%, for 5 years, then sliding to 4.5% by year 10. Discount rate = WACC, from India's bond yield less default spread, Damodaran's India equity risk premium, and a 2-year weekly beta against the Nifty 50. All debt is subtracted, not net debt, because operating profit already includes income from cash. Sources and dates are in `dcf.py`: check them a few times a year.
- Peer percentiles need at least 3 peers with a usable multiple.
- Infosys's accounts are in US dollars on Yahoo and are converted: average rate for the year for revenue, profit and cash flow, year-end rate for balances. The `source` field says so.
- If Yahoo has no Total Revenue (Asian Paints), use Operating Revenue and add a note.
