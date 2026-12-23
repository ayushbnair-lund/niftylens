# Pages and web addresses

Files here should stay thin: get the figures from `lib/data`, then hand them to `components/`. Next.js here is newer than you may remember, so check `node_modules/next/dist/docs/` before using a feature (see `AGENTS.md`).

| Address | File |
| --- | --- |
| `/` | `page.tsx`: the front page. Ready-made, and refreshed from the database about once an hour |
| `/app` | `app/(pages)/page.tsx`: dashboard. Opening this address in a new tab shows the front page first (`FRONT_PAGE_FIRST` in `layout.tsx`) |
| `/app/research` | `app/(pages)/research`: new research, only the question box |
| `/app/research/TITAN.NS` | `app/(workspace)/research/[ticker]`: the research screen, in three panes: the company, the conversation, and tabs for charts, peers, valuation and sources. On a phone the conversation is the first tab |
| `/app/company/TITAN.NS` | `app/(pages)/company/[ticker]`: price chart, accounts, ratios, peers, valuation, filings, Excel file |
| `/app/companies` | Screener: search, sector chips, choose columns, download as CSV |
| `/app/compare?t=TITAN,TRENT` | Two to four companies side by side |
| `/app/history` | Past conversations, from the visitor's own browser |
| `/app/evals` | Score, each run so far, and every question with the agent's full trace |
| `/app/methodology` | How it works: clickable diagram, rules, formulas, data sources, schedule, limitations. Update it when a formula or rule changes |
| `/api/agent` | Agent endpoint (streaming) |
| `/api/export/TITAN.NS` | Excel file for one company |

- `app/layout.tsx` inside this folder is the frame around the app: sidebar, top bar, phone tabs, command palette, disclaimer. `layout.tsx` next to this file is the frame around everything, front page included.
- Names in brackets, like `(pages)`, are only folders: they don't appear in the web address. `(pages)` holds ordinary pages, with some space around them and the disclaimer at the end.
- Colours are at the top of `globals.css`.
- Old addresses such as `/evals` are sent on to the new ones in `next.config.ts`.
