# What was built, and when it counted as done

## Definition of done (v1)
- [x] Pipeline fills the DB for 30 or more companies, and the compute.py tests pass
- [x] Spot checks: 3 companies' revenue and net income match their annual reports or Screener within 2% (23 of 24 figures on 23 December 2026. Asian Paints' FY2023 net income is 2.1% lower, because Screener includes minority interest)
- [x] Agent answers a question using 2 or more tools, with citations
- [x] Deployed on Vercel with a public URL
- [x] Evals page shows the score on 15 or more questions
- [x] README with architecture diagram, screenshots, setup steps and limitations

## Added in v2
Company documents, DCF, Excel export, banks and NBFCs. (Accounts were added too, then removed: anyone can use the agent without signing in.)

## Redesign (December 2026)
New interface following `UI_SPEC.md`: app frame, research workspace, dashboard, company profile, screener, compare, history, front page. Sign-in was removed. Files were grouped by area, each with its own guide.

## Wider coverage (December 2026)
From the largest companies to a much wider list from NSE, in two tiers, with a quality gate, automatic peer groups, and separate ratios for banks, NBFCs and insurers. Prices update on weekdays and everything else at the weekend. The site no longer says how many companies it covers, and says so gracefully when one isn't.

## Gold (December 2026)
The orange became yellow gold on black, everywhere. The front page opens with gold dust that forms a spinning ₹ coin, bursts as you scroll, and lands as mountains of real share prices.
