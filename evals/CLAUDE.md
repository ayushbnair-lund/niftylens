# Testing the agent

```
  questions.json        32 questions ("expect" is looked up in the database, "rule" says the right answer in words), including ones the agent should refuse or can't answer
  run_evals.py          Asks the deployed site, scores the answers, writes /data/eval_results.json. A full run on the live site also adds its score to /data/eval_history.json. Right answers are
                        looked up in the database, not typed in. Skips the daily limit with a code made from the
                        database password. --site tests another address, --only asks just some questions
  tests/                Pytest checks for the scoring itself
```

- `python evals/run_evals.py` asks the live site all 32 questions, takes about 5 minutes and uses roughly 60 to 100 of the 500 free AI requests a day. It replaces the published score, so publish whatever it says.
- While working on something, use `--only` with a few question ids. That never saves a score.
- Answers vary from run to run. On 23 December 2026 one run passed 32 of 32, and another later that day 26 of 32. Compare old and new on the same questions before blaming a change.
