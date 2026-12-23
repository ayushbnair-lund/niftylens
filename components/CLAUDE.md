# What visitors see

One folder per part of the site. `docs/UI_SPEC.md` is the full design brief and wins on anything about the interface. Read it only for a redesign or a new page: the rules below cover smaller changes.

| Folder | What it is |
| --- | --- |
| `landing/` | The front page. `GoldDust.tsx` is the opening: gold dust becomes a ₹ coin, and scrolling bursts it into mountains, where each ridge is one company's real share price. `coin.ts` works out where each speck goes. The words and card that move with it are in `app/globals.css` ("The front page's opening"). `usePlayer.ts` plays a saved run like a video. `HowItWorks.tsx` builds up as you scroll |
| `home/` | The dashboard: question box, suggested questions, market map (`MarketMap.tsx`), recent research |
| `research/` | The research screen. `Workspace.tsx` holds it together, `ask.ts` talks to the agent |
| `company/` | A company's profile: its tabs, yearly statements, filings |
| `companies/` | The screener table |
| `compare/`, `history/`, `evals/`, `methodology/` | Those pages |
| `charts/` | Every chart and figure table, used by several pages |
| `shared/` | Used everywhere: the agent's timeline, the note, source chips, up/down figures, loading boxes. `DitherRidges.tsx` is the dotted hills (their skyline is real prices) |
| `shell/` | The app's frame: sidebar, top bar, phone tabs, command palette. `pages.ts` lists every page once, for all of them |

**A page's folder may only use `shared/`, `charts/`, `shell/` and itself.** So a change to one page can't break another. `npm run check` enforces it. If two pages need the same thing, move it to `shared/`.

## Look and wording
- Gold on black: near-black #080806 with slightly warm greys, one yellow gold #FFC629, Cabinet Grotesk headlines, Geist text, Geist Mono for numbers. Colours are at the top of `app/globals.css`.
- Green and red mean gains, losses, pass and fail, and nothing else.
- Gold is only for things that are live, clickable or data, plus the front page's show. Chart shapes use a slightly darker gold (#E3AA1F). Text on gold is black. Buttons and fields are pills, panels have 12px corners. No spinners: use `Skeleton`.
- Never show how many companies are covered, or an index name. A company outside the coverage gets `shared/NotCovered.tsx` on a page, or the `notCovered` sentence in a search box, always with similar companies to try.
- The number of test questions and the test score appear on the Evals page only, never on the front page, Methodology or in the README.
- "Download as PDF" via print styles.
- A footer disclaimer on every page: "Educational project. Not investment advice."

## Front page
- The front page is the show and the app is the tool: big animation belongs on the front page only. Everything on it is real: prices, test questions, saved runs. Each animation has a still version for people who ask for less motion.
- `three` stays at 0.182: newer versions make `@react-three/fiber` print a warning in the browser.

## Research screen
- Research page shows a live timeline of agent steps: tool name, inputs, a one-line result summary, and time taken. This transparency is the main thing recruiters should notice.
- Final note rendered as markdown, with charts for revenue, EBITDA margin and ROE over 4 years, a peer comparison table, and the DCF with its assumptions and grid. Banks, NBFCs and insurers get their own four figures (`lib/kinds.ts`).
- In a note, each "(Source: ...)" the agent wrote is shown as a small number. Pointing at it shows the source and date, and clicking it opens the Sources tab at that source. A printout lists the sources at the end. The agent still writes sources in full, and the checks read that text.
- Each step can be opened to see exactly what the tool returned.
- Follow-up questions carry on the conversation. The browser sends only the codes of the earlier answers, and the server reads those answers from the database, so nobody can slip in made-up ones.
- /app/research/TITAN.NS?q=... asks the question straight away, unless the company's saved example already answers it. Adding &live=1 asks the agent anyway. ?run=... opens a saved answer. Its code can't be guessed, so only someone with the link can open it.
- "Replay" on a finished note plays its steps again without using the AI.

## Company profile and market map
- "Download these figures as Excel": live formulas, with the pipeline's answers saved in them.
- The market map, ticker tape and mountains show only the largest companies: more would be unreadable or slow.
- The market map uses darker shades (`--map-...`) so white text is readable. They were checked for colour-blind readers.
- "What is it worth?" shows the 52-week range, peer fair value and DCF on one scale against today's price.
