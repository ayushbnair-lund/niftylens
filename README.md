# NiftyLens

An AI agent that researches NSE-listed Indian companies. You pick a stock and ask a question. The agent decides which data to look up, then writes a short research note in which every number is sourced and dated.

**Status:** the data pipeline works and covers 38 companies. The website pages are placeholders, and the agent and evals are not built yet.

## How it works

```
[Python data pipeline]  -->  [Postgres (Neon)]  <--  [Next.js API: agent + tools]  <-->  [Next.js website]
```

- Python downloads the data and calculates every ratio.
- The AI only picks tools, interprets the results and writes. It never does maths or recalls numbers from memory.

## Folders

| Folder | What it holds |
| --- | --- |
| `app/` | Website pages and API routes |
| `lib/` | Agent tools, AI model, system prompt and database connection |
| `pipeline/` | Python data pipeline and its tests |
| `evals/` | Test questions and the scoring script |
| `data/` | Eval results shown on the website |
| `.github/workflows/` | Pipeline run on GitHub |

## Setup

You need Node.js 22 or newer and Python 3.11 or newer (tested on 3.15).

```bash
# Website: then open http://localhost:3000
npm install
npm run dev

# Python pipeline
python3 -m venv .venv
source .venv/bin/activate
pip install -r pipeline/requirements.txt
python -m pytest pipeline                    # test the formulas
python pipeline/run.py                       # download, calculate and print
python pipeline/run.py --show TITAN          # also print one company in full
python pipeline/run.py --save                # also save (needs DATABASE_URL)
```

The agent and pipeline will need two secrets in a file called `.env.local`, which Git ignores:

```
GOOGLE_GENERATIVE_AI_API_KEY=
DATABASE_URL=
```

## Still to add

Architecture diagram, screenshots and limitations.

---

Educational project. Not investment advice.
