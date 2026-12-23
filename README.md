# NiftyLens

An AI agent that researches Indian stocks. You pick an NSE-listed company and ask a question. The agent decides what to look up, then writes a short research note in which every number is sourced and dated.

**Live site: [niftylens-lilac.vercel.app](https://niftylens-lilac.vercel.app)**

![The agent's steps and its note on whether Titan is expensive](docs/images/research.png)

## Why it's different

AI models are good at explaining numbers and bad at remembering or calculating them. So here the AI does neither:

- **Python calculates every figure in advance.** The AI only picks what to look up, and explains it.
- **Code checks every note.** If a number isn't in the data the agent looked up, the note is rewritten or not shown as finished.
- **You can see each step.** The page shows what the agent looked up, what came back and how long it took.
- **It is tested in public.** The agent passed 23 of 24 test questions on 23 December 2026. The [Evals page](https://niftylens-lilac.vercel.app/evals) shows every answer, including the failure.

## How it works

```mermaid
flowchart LR
    subgraph daily [Every weekday evening]
        Y[Yahoo Finance] --> P[Python pipeline<br/>ratios and fair values]
    end
    P --> D[(Postgres database)]
    subgraph ask [When you ask a question]
        W[Website] -->|question| A[AI agent<br/>Gemini]
        A <-->|up to 8 steps| T[7 tools]
        A --> C[Number check]
        C -->|note| W
    end
    D --> T
```

Yahoo Finance often blocks or limits cloud servers, so data is downloaded once a day and stored, never fetched while someone waits. That also means every figure can be traced to a source and a date.

| Part | Built with |
| --- | --- |
| Website | Next.js, TypeScript, Tailwind CSS, Recharts, hosted on Vercel |
| Agent | Vercel AI SDK with Google Gemini, plus a backup model |
| Database | Neon Postgres |
| Data pipeline | Python, pandas and yfinance, run by GitHub Actions |

The [Methodology page](https://niftylens-lilac.vercel.app/methodology) explains every formula.

![Charts for Titan and a comparison with its peers](docs/images/charts.png)

## How it is tested

- **Agent:** 24 questions on valuation, peers, trends, missing data, and things it should refuse. Code looks up the right answers in the database, then checks each reply for the right figures, invented numbers, mixed-up rises and falls, unproven causes and investment advice.
- **Data:** revenue and net income for Titan, TCS and Asian Paints were compared with Screener over 4 years. 23 of 24 figures were within 2%. The other was 2.1% lower, because Screener's net profit includes minority interest and this project's doesn't.
- **Formulas:** each one has unit tests, which run before every data update.

![The Evals page, showing 23 of 24 passed](docs/images/evals.png)

## Limitations

- All data comes from Yahoo Finance, which can have gaps or mistakes. Known problems are shown as notes on each company's page.
- Prices update once a day on weekdays, not live.
- The agent has no news or company reports. It can show what changed, but not prove why.
- Fair value only compares a company with hand-picked peers. If the whole group is expensive, the fair value will be high too.
- It covers 38 Nifty 50 companies. Banks, lenders and insurers are left out, because these ratios don't suit their accounts.
- The number check proves that a figure came from the data. It can't prove that the sentence around it is right.
- The test questions were also used to improve the agent, so expect it to do a little worse on new ones.
- The AI runs on a free service, so each visitor gets 3 new questions a day. Visitors in the EEA, UK and Switzerland can only read the saved examples, because of that service's terms.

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

**3. Fill the database.** This creates the tables and takes about 2 minutes.

```bash
python pipeline/run.py --save
```

**4. Start the website**, then open http://localhost:3000.

```bash
npm run dev
```

### Useful commands

| Command | What it does |
| --- | --- |
| `python pipeline/run.py --show TITAN` | Prints one company in full, without saving |
| `python -m pytest pipeline evals` | Tests the formulas and the scoring |
| `npm test` | Tests the number check |
| `python evals/run_evals.py --site http://localhost:3000` | Asks your own copy all 24 questions. Replaces the saved results |

To update the data every day, add `DATABASE_URL` as a secret in your GitHub repo's Actions settings. The schedule is in `.github/workflows/pipeline.yml`.

## Folders

| Folder | What it holds |
| --- | --- |
| `app/`, `components/` | Website pages, API routes and page parts |
| `lib/` | The agent's tools, instructions, AI models and number check |
| `pipeline/` | Data download, formulas and their tests |
| `evals/` | Test questions and the scoring script |
| `data/` | The latest eval results |

---

Educational project. Not investment advice.
