# NiftyLens

An AI agent that researches Indian stocks. You search for an NSE-listed company and ask a question. The agent decides what to look up, then writes a short research note in which every number is sourced and dated. For the largest companies it can also search earnings calls and annual reports, and it links to the exact page.

**Live site: [niftylens-lilac.vercel.app](https://niftylens-lilac.vercel.app)**

![The front page, with a rupee coin made of gold dust](docs/images/home.png)

![The agent's steps and its note on whether Titan is expensive](docs/images/research.png)

## Why it's different

AI models are good at explaining numbers and bad at remembering or calculating them. So here the AI does neither:

- **Python calculates every figure in advance.** The AI only picks what to look up, and explains it.
- **Code checks every note.** If a number or a cited page isn't in what the agent looked up, the note is rewritten or not shown as finished.
- **You can see each step.** The page shows what the agent looked up, what came back and how long it took. Click any source number in a note to see where the figure came from.
- **It is tested in public.** The agent passed all 32 test questions in its last full run, on 23 December 2026. More have been added since, for smaller companies and insurers. Its answers vary a little from run to run, so expect some runs to score lower. The [Evals page](https://niftylens-lilac.vercel.app/app/evals) shows every answer and every step.

## What it can do

- **Research notes** on listed Indian companies, large and small. Banks, NBFCs and insurers get their own ratios.
- **Honest gaps:** if a company's data isn't good enough yet, the site says so and suggests similar ones.
- **Follow-up questions** that carry on the same conversation.
- **Company documents:** for the largest companies, searches the last four earnings calls and the latest annual report.
- **Two valuations:** a range based on peers, and a DCF with every assumption shown.
- **A market map, a screener and side-by-side comparison** of up to four companies.
- **Excel download** with live formulas, so you can change the assumptions yourself.
- **No account needed.** Past questions are kept in your own browser.

## How it works

```mermaid
flowchart LR
    subgraph daily [Prices every weekday, accounts every week]
        Y[Yahoo Finance] --> P[Python pipeline<br/>ratios, fair values, DCF,<br/>data checks]
    end
    subgraph weekly [Every week]
        F[Earnings calls and<br/>annual reports] --> R[PDF reader]
    end
    R --> D
    P --> D[(Postgres database)]
    subgraph ask [When you ask a question]
        W[Website] -->|question| A[AI agent<br/>Gemini]
        A <-->|up to 8 steps| T[9 tools]
        A --> C[Safety check]
        C -->|note| W
    end
    D --> T
```

Yahoo Finance often blocks or limits cloud servers, so data is downloaded on a schedule and stored, never fetched while someone waits. That also means every figure can be traced to a source and a date.

| Part | Built with |
| --- | --- |
| Website | Next.js, TypeScript, Tailwind CSS, Recharts, hosted on Vercel |
| Front page | Three.js for the gold coin that bursts into mountains drawn from real share prices, and GSAP for the scrolling |
| Agent | Vercel AI SDK with Google Gemini, plus a backup model |
| Database | Neon Postgres |
| Data pipeline | Python, pandas, yfinance and pypdf, run by GitHub Actions |

The [Methodology page](https://niftylens-lilac.vercel.app/app/methodology) explains every formula.

![What Titan is worth by four methods, against today's price](docs/images/charts.png)

## How it is tested

- **Agent:** questions on valuation, peers, trends, banks, insurers, company documents, missing data, and things it should refuse. Code looks up the right answers in the database, then checks each reply for the right figures, invented numbers, mixed-up rises and falls, unproven causes and investment advice.
- **Data:** revenue and net income for Titan, TCS and Asian Paints were compared with Screener over 4 years. 23 of 24 figures were within 2%. The other was 2.1% lower, because Screener's net profit includes minority interest and this project's doesn't. Every company also passes automatic checks before it appears: complete accounts, a balance sheet that adds up, and a share count that fits.
- **Formulas:** each one has unit tests, which run before every data update.

![The Evals page, showing 32 of 32 passed](docs/images/evals.png)

## Limitations

- All figures come from Yahoo Finance, which can have gaps or mistakes. Known problems are shown as notes on each company's page.
- Prices update once a day on weekdays, not live.
- The agent has no news. For reasons it relies on what the company itself said, which may be one-sided. Only the largest companies have documents to search, and a few of those block automatic downloads.
- The DCF uses the same simple rules for every company, and small changes in its assumptions move the answer a lot.
- Fair value only compares a company with similar listed ones, picked by hand for the largest and by a rule for the rest. If the whole group is expensive, the fair value will be high too.
- Some well-known companies aren't covered yet, because Yahoo's data for them is incomplete or wrong. HDFC Bank is one.
- Insurers are usually judged on embedded value and solvency, which Yahoo doesn't have, so read their valuations with extra care.
- The number check proves that a figure came from the data. It can't prove that the sentence around it is right.
- The test questions were also used to improve the agent, so expect it to do a little worse on new ones.
- The AI runs on a free service, so each visitor gets 10 new questions a day. Visitors in the EEA, UK and Switzerland can only read the saved examples, because of that service's terms.

## Run it yourself

You need Node.js 22 or newer, Python 3.11 or newer, a Postgres database ([Neon](https://neon.com) has a free plan) and a [Gemini API key](https://aistudio.google.com/apikey).

**1. Install**

```bash
npm install
python3 -m venv .venv
source .venv/bin/activate
pip install -r pipeline/requirements.txt
```

**2. Add your two secrets** in a file called `.env.local`. Git ignores this file, so they stay on your computer.

```
GOOGLE_GENERATIVE_AI_API_KEY=your-key
DATABASE_URL=your-database-address
```

**3. Fill the database.** This creates the tables and takes about 20 minutes, because Yahoo limits how fast you can ask.

```bash
python pipeline/run.py --save
```

**4. Add the company documents** (optional). This takes about half an hour the first time, because it downloads slowly on purpose.

```bash
python pipeline/documents.py --save
```

**5. Start the website**, then open http://localhost:3000.

```bash
npm run dev
```

### Useful commands

| Command | What it does |
| --- | --- |
| `python pipeline/run.py --prices --save` | Updates only the prices, which is much quicker |
| `python pipeline/run.py --only TITAN --show TITAN` | Prints one company in full, without saving |
| `python -m pytest pipeline evals` | Tests the formulas and the scoring |
| `python pipeline/documents.py --only TITAN` | Reads one company's documents and prints a sample, without saving |
| `npm run check` | Checks everything at once: types, code style and all the tests |
| `python evals/run_evals.py --site http://localhost:3000` | Asks your own copy every test question. Replaces the saved results |

To keep the data up to date, add `DATABASE_URL` as a secret in your GitHub repo's Actions settings. The schedules are in `.github/workflows/`.

## Folders

| Folder | What it holds |
| --- | --- |
| `app/` | Website pages, their addresses and the API |
| `components/` | What visitors see: one folder per page, plus `shared/`, `charts/` and `shell/` |
| `lib/agent/` | The agent: instructions, tools, AI models and number check |
| `lib/data/` | Reads the database for the pages, and builds the Excel file |
| `lib/browser/` | Small helpers that run on the visitor's device |
| `pipeline/` | Data download, formulas and their tests |
| `evals/` | Test questions and the scoring script |
| `data/` | The latest eval results |
| `docs/` | The design brief, what was built when, and pictures |

Each main folder has a `CLAUDE.md` that explains its files and rules.

---

Educational project. Not investment advice.
