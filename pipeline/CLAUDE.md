# The data pipeline (Python)

Fetches the data, works out every ratio and valuation, and fills the database. It shares no code with the website: the database tables are the only link between them. Rename or remove a column only after checking who reads it in `lib/`.

```
  lists/                NSE's official list of companies, as downloaded. The file name is the only place its size appears
  universe.py           Who is followed: tiers, sectors, kinds, hand-made peer groups, hand-written cautions
  fetch.py              Pulls data from yfinance, in batches with pauses
  compute.py            Ratios and valuation (pure functions, unit tested)
  dcf.py                Discounted cash flow, with every assumption at the top
  peers.py              Finds peers by rule for tier 2
  quality.py            The quality gate: ok, marked or hidden, with the reasons
  documents.py          Reads earnings calls and annual reports (PDFs) into Postgres. --save, --only TITAN
  load.py               Writes to Postgres. Holds every table definition
  run.py                Ties it together. --save: everything (about 20 minutes). --prices --save: only new prices.
                        --show TITAN prints one company in full. --only TITAN TCS: just these, never saved
  tests/                Pytest checks for all of the above
```

The repository is public, so GitHub pauses these schedules after 60 days without a push. To restart them: Actions tab, pick the workflow, "Enable workflow". The run logs are public too, so never print a secret.

Schedules, in `.github/workflows/`:
- `pipeline.yml`: new prices, multiples, fair values and DCFs at about 6:47 pm India time, Monday to Friday. Everything else on Saturday mornings. Can also be started by hand
- `documents.yml`: looks for new company documents on Sunday mornings (tier 1 only)

## Universe
The Nifty 500, from NSE's official file in `lists/`. To update it, download the new file from NSE's website, replace the old one and do a full run. Companies that left the list stop being covered. Never show the list's name or size to visitors.

- **Tier 1**: the Nifty 50, in `COMPANIES`. Hand-made peer groups, hand-written cautions and searchable documents. Four names are in tier 2 instead: HDFC Life, SBI Life, Jio Financial and HDFC Bank.
- **Tier 2**: the rest. Full accounts, ratios and valuation, with peers found by `peers.py`: same industry and kind, 0.3 to 3 times the market cap, at most 8. With fewer than 3, the peer table is filled from the wider sector but there is no fair value. A fair value over 2 times the price (or under half) gets a warning, and past 3 times (or a third) it isn't shown: the peers are the problem, not the share.
- **Peer only** (`PEER_ONLY`, no tier): a few companies outside the list that tier 1 is compared with. Nobody can research them.

Four kinds, each with its own ratios: `company`, `bank`, `nbfc`, `insurer`. Exchanges, brokers and asset managers count as companies. A new financial company that isn't sorted yet lands in `UNSORTED` and stays hidden until someone adds it to a group.

## The quality gate
`quality.py` checks each company after the numbers are worked out. The verdict and reasons are in `companies.quality` and `quality_reasons`, and in the log.
- **hidden**: not covered. Incomplete data (needs a complete latest year and at least 3 complete years), old prices or accounts, an impossible balance sheet, operating profit above sales, a share count that doesn't fit, listed or split off too recently. Its row stays so the site can name it, but its figures are deleted.
- **marked**: covered, with the reasons as notes on its page that the agent reads too.
- `EXCLUDED` in `universe.py` hides a company by hand: HDFC Bank (its equity on Yahoo is 39% too high) and the property trusts.

The limits were set by comparing odd-looking companies and a random sample with Screener in December 2026. A hidden company returns by itself once Yahoo's data is right.

A failed download is not a verdict: that company keeps last week's data. If more than 3 hand-picked companies or 15% of all are missing, nothing is saved, because missing peers would shift medians and fair values.

Yahoo sends some GitHub machines data with gaps, always for the same few companies. Two gaps are filled, both checked: a missing share count comes from Yahoo's share-count history (within 0.1%), and a blank cash total is the sum of its two parts, but only if that sum matches in the company's other years.

Fair values are switched off, with the reason in `method_note`, for companies with no fair Indian peers, such as IndiGo (no other listed airline with data), Tata Motors Passenger Vehicles (mostly Jaguar Land Rover) and Bajaj Finserv (a holding company for lending and insurance). The list is `_NO_VALUATION`.

There is no DCF for banks, NBFCs, insurers, companies that own one (`_NO_DCF`), any company that earns under 5% on its capital or is worth less than its debt, or where the value would be under a tenth of the price. `method_note` gives the reason.

The daily run keeps last weekend's accounts and only moves the price. A company that split its shares or fell by a third in a day waits for the next full run, because its old prices and share count would be wrong.

Company documents: links come from each company's public Screener page, read slowly (6 seconds apart). Some companies' sites refuse automatic downloads (Apollo Hospitals) or have dead links, so those documents are missing. Don't work around a refusal.

## Database schema
- `companies`: ticker (PK), name, sector, industry, kind ('company', 'bank', 'nbfc' or 'insurer'), tier (1, 2, or empty for extra peers), covered (can people research it?), quality and quality_reasons (what the gate said), peer_group (text[]), notes (text[], data warnings the agent should mention), about (Yahoo's description of the business), inputs (jsonb, what the daily run needs besides the price)
- `snapshots`: ticker, as_of (date), price, market_cap_cr, pe, pb, ev_ebitda, dividend_yield, high_52w, low_52w
- `financials`: ticker, fiscal_year, revenue_cr, ebitda_cr, ebit_cr, net_income_cr, total_assets_cr, current_liabilities_cr, total_equity_cr, total_debt_cr, cash_cr, cfo_cr, capex_cr, fcf_cr, shares_cr, source, fetched_at. Banks and NBFCs fill nii_cr (net interest income), interest_income_cr and loans_cr instead of the cash flow columns. Insurers fill claims_cr. For NBFCs and insurers, revenue_cr is total income
- `ratios`: ticker, fiscal_year, ebitda_margin, net_margin, roe, roce, debt_to_equity, revenue_growth, pat_growth, fcf_margin, asset_turnover. Banks and NBFCs fill nim, roa, equity_to_assets, nii_growth, loan_growth, roe and pat_growth. NBFCs also fill revenue_growth, net_margin and debt_to_equity. Insurers fill revenue_growth, net_margin, claims_to_income, roa, roe, equity_to_assets and pat_growth
- `valuation`: ticker, as_of, peer_median_pe, peer_p25_pe, peer_p75_pe, peer_median_ev_ebitda, peer_median_pb (banks, NBFCs, insurers), fair_value_low, fair_value_mid, fair_value_high, by_method (jsonb, the range from each method on its own), method_note
- `price_history`: ticker, date, close. Daily closes for about 2 years (750 days), for researchable companies only, to fit in Neon's free half gigabyte. Fully refreshed each weekend. Adjusted for splits and bonus issues, but not for dividends or demergers
- `dcf`: ticker, as_of, every input, value_low/mid/high, growth_in_price (the growth today's price needs), years (jsonb, the forecast), grid (jsonb), method_note
Only the newest `valuation` and `dcf` row of each company is kept, and 60 days of `snapshots`.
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
- Banks and NBFCs: net interest margin = Net interest income / Average total assets (lower than banks quote, which use interest-earning assets). ROA = Net income / Average total assets. Fair value averages peer P/E and peer P/B. P/B uses the newest quarter's equity, because lenders raise money often. An NBFC's net interest figures are left out if interest is under 40% of its income. If Yahoo has fewer than 4 quarters, P/E uses Yahoo's own EPS, with a note.
- Insurers: total income is premiums plus investment income, so it moves with the stock market. Claims to income = claims and benefits / total income. Fair value works like a bank's. Embedded value, solvency and the combined ratio aren't on Yahoo.
- DCF: cash flow = operating profit after tax x (1 - growth / return on new investment), so growth is paid for out of profit. New investment earns the return on capital, or the discount rate if that is higher (otherwise Reliance would come out at 3% of its price). Not past free cash flow: that counts today's spending on growth for ever, and gave absurd values (Titan at 3% of its price). Growth = past revenue growth, kept within 3% to 15%, for 5 years, then sliding to 4.5% by year 10. Discount rate = WACC, from India's bond yield less default spread, Damodaran's India equity risk premium, and a 2-year weekly beta against the Nifty 50. All debt is subtracted, not net debt, because operating profit already includes income from cash. Sources and dates are in `dcf.py`: check them a few times a year.
- Peer percentiles need at least 3 peers with a usable multiple.
- Infosys's accounts are in US dollars on Yahoo and are converted: average rate for the year for revenue, profit and cash flow, year-end rate for balances. The `source` field says so.
- If Yahoo has no Total Revenue (Asian Paints), use Operating Revenue and add a note.
