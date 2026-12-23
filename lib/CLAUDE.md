# Code the pages share

`types.ts` holds shapes used on both sides, `format.ts` turns figures into text for pages, `links.ts` holds web addresses.

**`data/`** reads the database for the pages (on the server)
- `db.ts`: the database connection
- `companies.ts`: figures for the pages. `dcf.ts`: the DCF and its grid
- `landing.ts`: everything the front page shows, kept for an hour
- `excel.ts`: builds the Excel file
- `evals.ts`: reads the two eval files for the pages
- `examples.ts`: the example questions. Each needs a saved note (`agent_runs.is_example`)

**`browser/`** runs on the visitor's own device
- `find-company.ts`: works out which company a typed question is about
- `sources.ts`: turns each "(Source: ...)" in a note into a number, and finds what that source said
- `replay.ts`: plays back a saved run. Steps are real, only the pauses are made up
- `followups.ts`: the three "Ask next" ideas. Plain rules, no AI
- `history.ts`: past conversations, kept in the visitor's own browser. Nothing is sent to the server
- `market.ts`: knows when NSE is open. Add its new holiday list each December
- `palette.ts`: opens the command palette
- `gsap.ts`: loads the scroll animation library after the page has drawn
- `use-still.ts`: tells whether the visitor asked their device for less motion
- `quiet-tabs.ts`: hides the keyboard outline when a tab is clicked with a mouse

**`agent/`** is the AI agent, with its own guide.
