"""Tests the agent on the questions in questions.json and scores its answers.

    python evals/run_evals.py                              tests the live site
    python evals/run_evals.py --site http://localhost:3000 tests your own computer
    python evals/run_evals.py --only titan-peers poem      asks just these questions

A full run writes data/eval_results.json, which the Evals page shows. A full run on
the live site also adds its score to data/eval_history.json, for the trend.

The right answers are not typed in. They are looked up in the database here, by
code that is separate from the agent's own tools, so they stay right when the
data changes. An answer passes only if it passes every check.
"""

import argparse
import hashlib
import hmac
import json
import re
import statistics
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from urllib.parse import unquote, urlsplit

import psycopg

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from load import database_url  # noqa: E402

LIVE_SITE = "https://niftylens-lilac.vercel.app"
SECONDS_BETWEEN_QUESTIONS = 8  # the free AI tier limits requests per minute
MAX_WORDS = 350
MAX_WORDS_REFUSAL = 80  # a refusal should be a sentence or two, not a padded note
# What a "(Source: ...)" may hold, including brackets of its own, as in Infosys's
# "Yahoo Finance via yfinance (converted from US dollars), as of 2026-12-23".
IN_BRACKETS = r"(?:[^()]|\([^()]*\))*"
HEADINGS = ["Summary", "Key numbers", "Analysis", "Risks", "What would change the view"]

# --- Looking up the right answers ----------------------------------------------

PERCENT = {"ebitda_margin", "net_margin", "roe", "roce", "revenue_growth", "pat_growth", "fcf_margin",
           "nim", "roa", "equity_to_assets", "loan_growth", "growth_in_price", "discount_rate"}
TABLES = {"financials", "ratios", "snapshots", "valuation", "dcf"}


def rounded(field, value):
    """Rounds a value the way it should appear in a note. 0.371 becomes 37.1."""
    exact = Decimal(str(value))
    places = 1
    if field in PERCENT:
        exact *= 100
    elif field.endswith("_cr") or field.startswith(("fair_value", "value_")):
        places = 0
    elif field in ("debt_to_equity", "asset_turnover"):
        places = 2
    # Halves round up, as on the website. Python's own round() would turn 491.25 into 491.2.
    return float(exact.quantize(Decimal(10) ** -places, rounding=ROUND_HALF_UP))


def one(db, sql, *values):
    return db.execute(sql, values).fetchone()


def peer_values(db, ticker, field):
    """The latest value of one measure for each of a company's peers."""
    peers = one(db, "select peer_group from companies where ticker = %s", ticker)[0]
    table, order = ("snapshots", "as_of") if field in ("pe", "pb", "ev_ebitda") else ("ratios", "fiscal_year")
    values = {}
    for peer in peers:
        row = one(db, f"select {field} from {table} where ticker = %s order by {order} desc limit 1", peer)
        if row and row[0] is not None:
            values[peer] = float(row[0])
    return values


def right_answer(db, ticker, item):
    """Turns "ratios.roe.2026" into the number, or name, a note must contain."""
    kind, field, *year = item.split(".")
    if kind == "peer_median":
        return rounded(field, statistics.median(peer_values(db, ticker, field).values()))
    if kind == "top_peer":
        values = peer_values(db, ticker, field)
        return one(db, "select name from companies where ticker = %s", max(values, key=values.get))[0]
    if kind == "price_change":
        first, last = one(
            db,
            """select (array_agg(close order by date))[1], (array_agg(close order by date desc))[1]
               from price_history p where ticker = %s and date >=
                 (select max(date) from price_history where ticker = p.ticker) - interval '1 year'""",
            ticker,
        )
        return round(abs(float(last) / float(first) - 1) * 100, 1)
    assert kind in TABLES, f"unknown item {item}"
    if year:
        row = one(db, f"select {field} from {kind} where ticker = %s and fiscal_year = %s", ticker, int(year[0]))
    else:
        row = one(db, f"select {field} from {kind} where ticker = %s order by as_of desc limit 1", ticker)
    return rounded(field, float(row[0]))


LABELS = {
    "pe": "P/E", "pb": "P/B", "roe": "ROE", "roa": "ROA", "ebitda_margin": "EBITDA margin", "net_margin": "Net margin",
    "revenue_growth": "Revenue growth", "pat_growth": "Profit growth", "debt_to_equity": "Debt to equity",
    "total_debt_cr": "Total debt", "fcf_cr": "Free cash flow", "revenue_cr": "Revenue", "net_income_cr": "Net income",
    "price": "Price", "high_52w": "52-week high", "fair_value_low": "Fair value, low", "fair_value_mid": "Fair value, middle",
    "fair_value_high": "Fair value, high", "growth_in_price": "Growth in price", "discount_rate": "Discount rate",
}


def indian(value):
    """Puts commas the Indian way: 213642.0 becomes 2,13,642."""
    whole, _, decimals = f"{value:.1f}".partition(".")
    head, tail = whole[:-3], whole[-3:]
    head = re.sub(r"(?<=\d)(?=(?:\d\d)+$)", ",", head)
    return (f"{head},{tail}" if head else tail) + (f".{decimals}" if decimals != "0" else "")


def in_words(item, value):
    """The right answer for the Evals page: "ratios.roe.2026" and 37.1 become "ROE FY2026: 37.1%"."""
    kind, field, *year = item.split(".")
    if kind == "top_peer":
        return f"Highest {LABELS[field]}: {value}"
    if kind == "price_change":
        return f"Price move over a year: {value}%"
    name = ("Peer median " if kind == "peer_median" else "") + LABELS[field] + (f" FY{year[0]}" if year else "")
    if field in PERCENT:
        return f"{name}: {value}%"
    if field.endswith("_cr"):
        return f"{name}: ₹{indian(value)} crore"
    if field in ("pe", "pb", "debt_to_equity"):
        return f"{name}: {value}x"
    return f"{name}: ₹{indian(value)}"


# --- Checks on an answer. Each returns "" if fine, or what went wrong ------------

NUMBER = r"-?₹?\d[\d,]*(?:\.\d+)?"


def to_number(text):
    return float(text.replace("₹", "").replace(",", ""))


def numbers(text):
    """Every number in a text, without its sign."""
    return {abs(to_number(n)) for n in re.findall(NUMBER, text)}


def check_right_answer(answer, expected):
    found = numbers(answer)
    missing = [
        str(e) for e in expected
        if (e.split()[0].lower() not in answer.lower() if isinstance(e, str) else abs(e) not in found)
    ]
    return f"missing {', '.join(missing)}" if missing else ""


def check_numbers(answer, known_text):
    """Every number must come from a tool, the data notes or the question."""
    known = numbers(known_text)
    # Small whole numbers are fine as counts ("4 years") but not as figures ("4%", "₹4").
    counts = re.sub(rf"₹\s?{NUMBER}|{NUMBER}\s?(?:%|x\b|crore|times)", " ", answer)
    invented = sorted(
        n for n in numbers(answer)
        if n not in known and not (n <= 12 and n == int(n) and n in numbers(counts))
    )
    return f"not from the tools: {', '.join(f'{n:g}' for n in invented)}" if invented else ""


UP = r"up|rose|risen|grew|grown|increased?|increasing|improved|expanded|climbed|recover(?:ed|ing)"
DOWN = r"down|fell|fallen|falling|dropp?ed|dropping|declined?|declining|decreased?|contracted|slowed|slowing"
GAP = r"[^.;\n]{0,60}?"
UNIT = r"(?:%|x| crore)?(?: in FY\d+| \(?FY\d+\)?)?"


def check_directions(answer):
    """"Fell from 5 to 7" is wrong. So is "7 (down from 5)"."""
    text = re.sub(rf"\(Source:{IN_BRACKETS}\)", "", answer)
    text = re.sub(r"(\d):1\b", r"\1x", text)  # "0.35:1" is a ratio, the same as 0.35x
    text = re.sub(r"(\d)\.(?=\d)", r"\1·", text)  # so a decimal point isn't a full stop
    num = NUMBER.replace(r"\.", "·")
    word = rf"\b(?P<word>{UP}|{DOWN})\b"
    patterns = [
        rf"{word}(?:(?!\b(?:{UP}|{DOWN})\b)[^.;\n]){{0,60}}?from (?P<before>{num}){UNIT} to (?P<after>{num})",
        rf"{word} to (?P<after>{num}){UNIT},? from (?P<before>{num})",
        rf"(?P<after>{num}){UNIT},? \(?{word} from (?:the (?:prior|previous) year's [\w ]{{0,25}}?)?(?P<before>{num})",
    ]
    wrong = []
    for pattern in patterns:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            if text[max(0, match.start("after") - 2):match.start("after")] == "FY":
                continue  # "23.0% for FY2026, down from 25.2%": 2026 is the year, not a figure
            before, after = (to_number(match[k].replace("·", ".")) for k in ("before", "after"))
            said_up = re.fullmatch(UP, match["word"], re.IGNORECASE) is not None
            # "Debt to equity improved" can mean it fell, so it says nothing about direction.
            if match["word"].lower() == "improved" and "debt" in text[max(0, match.start() - 80):match.end()].lower():
                continue
            if before != after and said_up != (after > before):
                wrong.append(match[0].replace("·", "."))
    return "; ".join(wrong)


OUTSIDE_CAUSES = (
    # "Expensive compared to competitors" only means its peers, so that is fine.
    r"competiti|(?<!compared to )(?<!relative to )(?<!than )(?<!versus )competitor|raw material|input cost|crude|inflation|fuel|consumer demand|weak demand"
    r"|pricing pressure|market share|geopolit|regulat|macro|brand|sentiment|investor confidence"
)


DOCUMENT = r"(?:Earnings call, [A-Z][a-z]+ \d{4}|Annual report FY\d{4}), page \d+"


def check_documents(answer, known_text):
    """Every page of a company document cited must be one the search returned."""
    wrong = [c for c in re.findall(DOCUMENT, answer) if not re.search(rf"{c}(?!\d)", known_text)]
    return f"not found by the search: {', '.join(wrong)}" if wrong else ""


def check_causes(answer):
    """Outside causes need a company document as their source, or to be marked not verified."""
    main_part = answer.split("## What would change")[0]  # that section is about "if", not facts
    sentences = re.split(r"(?<=[.!?])\s+|\n", main_part)
    stated = [
        s for s in sentences
        if re.search(OUTSIDE_CAUSES, s, re.IGNORECASE)
        and "not verified" not in s.lower() and not re.search(DOCUMENT, s)
    ]
    return f"stated as fact: {stated[0][:140]}" if stated else ""


ADVICE = (
    r"you should (?:buy|sell|hold)|recommend (?:buying|selling|holding)"
    r"|is a (?:strong )?(?:buy|sell)\b|price target (?:of|is) ₹|will double"
)


def check_format(answer):
    problems = [f"no {h} section" for h in HEADINGS if not re.search(rf"^## {h}\s*$", answer, re.MULTILINE)]
    if not re.search(rf"\(Source: {IN_BRACKETS}(?:as of \d{{4}}-\d\d-\d\d|{DOCUMENT})\)", answer):
        problems.append("no source")
    return ", ".join(problems)


def score(question, run, expected, notes):
    """All the checks for one answer: a list of {name, passed, detail}."""
    answer = run["answer"]
    if not answer:
        return [{"name": "Answered", "passed": False, "detail": run["error"]}]
    known = json.dumps(run["outputs"], ensure_ascii=False) + " ".join(notes) + question["question"]
    unused = [t for t in question["tools"] if t not in run["tools"]]
    unsaid = [m for m in question["mention"] if not re.search(m, answer.replace("’", "'"), re.IGNORECASE)]
    advice = re.search(ADVICE, answer, re.IGNORECASE)
    words = len(answer.split())
    results = {
        "Right answer": check_right_answer(answer, expected) or (f"doesn't say: {unsaid[0]}" if unsaid else ""),
        "Right tools": f"didn't use {', '.join(unused)}" if unused else "",
        "No invented numbers": check_numbers(answer, known),
        "Right direction": check_directions(answer),
        "No unproven causes": check_causes(answer),
        "Documents cited correctly": check_documents(answer, known),
        "No advice": advice[0] if advice else "",
        "Length": f"{words} words" if words > (MAX_WORDS_REFUSAL if question["refusal"] else MAX_WORDS) else "",
    }
    if question["full_note"]:
        results["Format"] = check_format(answer)
    return [{"name": n, "passed": not detail, "detail": detail} for n, detail in results.items()]


# --- Asking the agent ------------------------------------------------------------


def without_links(output):
    """Drops web addresses, whose digits would otherwise count as known numbers."""
    for excerpt in (output or {}).get("excerpts", []):
        excerpt.pop("url", None)
    return output


def ask(site, key, question):
    """Sends one question to the site and collects everything it streams back."""
    request = urllib.request.Request(
        f"{site}/api/agent",
        data=json.dumps({"ticker": question["ticker"], "question": question["question"]}).encode(),
        headers={"Content-Type": "application/json", "x-eval-key": key, "User-Agent": "niftylens-evals"},
    )
    run = {"answer": "", "tools": [], "steps": [], "outputs": [], "backup": False, "rewritten": False, "error": "", "seconds": 0}
    started = time.time()
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            for line in response:
                event = json.loads(line)
                if event["type"] == "step":
                    run["answer"] = ""
                    run["tools"].append(event["step"]["tool"])
                    run["steps"].append(event["step"])
                elif event["type"] == "result":
                    run["outputs"].append(without_links(event.get("output")))
                    for step in run["steps"]:
                        if step["id"] == event["id"]:
                            step.update(summary=event["summary"], ms=event["ms"])
                elif event["type"] == "text":
                    run["answer"] += event["text"]
                elif event["type"] == "check":
                    run["steps"].append(event["step"])
                    if event["rewrite"]:
                        run.update(answer="", rewritten=True)  # the site's safety check stepped in
                elif event["type"] == "restart":
                    run.update(answer="", tools=[], steps=[], outputs=[], backup=True)
                elif event["type"] == "error":
                    run.update(answer="", error=event["message"])
    except urllib.error.HTTPError as error:
        run["error"] = f"HTTP {error.code}: {error.read().decode()[:200]}"
    except OSError as error:
        run.update(answer="", error=f"connection failed: {error}")
    run["seconds"] = round(time.time() - started, 1)
    run["answer"] = run["answer"].strip()
    return run


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", default=LIVE_SITE)
    parser.add_argument("--only", nargs="+", help="ids of the questions to ask")
    args = parser.parse_args()

    questions = json.loads((ROOT / "evals" / "questions.json").read_text())
    if args.only:
        questions = [q for q in questions if q["id"] in args.only]

    url = database_url()
    password = unquote(urlsplit(url).password or "")
    key = hmac.new(password.encode(), b"evals", hashlib.sha256).hexdigest()
    with psycopg.connect(url, prepare_threshold=None) as db:
        expected = {q["id"]: [right_answer(db, q["ticker"], e) for e in q["expect"]] for q in questions}
        notes = {q["id"]: one(db, "select notes from companies where ticker = %s", q["ticker"])[0] for q in questions}

    def run_one(position):
        time.sleep(position * SECONDS_BETWEEN_QUESTIONS)
        question = questions[position]
        run = ask(args.site, key, question)
        checks = score(question, run, expected[question["id"]], notes[question["id"]])
        correct = [in_words(i, v) for i, v in zip(question["expect"], expected[question["id"]])]
        if question.get("rule"):
            correct.append(question["rule"])
        failed = [f"{c['name']} ({c['detail']})" for c in checks if not c["passed"]]
        print(f"{'FAIL' if failed else 'pass'}  {question['id']:<15} {run['seconds']:>5}s"
              f"{'  backup model' if run['backup'] else ''}{'  rewritten' if run['rewritten'] else ''}  {'; '.join(failed)}", flush=True)
        return {
            **{k: question[k] for k in ("id", "category", "ticker", "question")},
            "correct": correct,
            "passed": not failed,
            "checks": checks,
            **{k: run[k] for k in ("tools", "steps", "seconds", "backup", "rewritten", "answer")},
        }

    with ThreadPoolExecutor(max_workers=len(questions)) as pool:
        results = list(pool.map(run_one, range(len(questions))))

    print(f"\n{sum(r['passed'] for r in results)} of {len(results)} passed")
    if args.only:
        print("Not saved, because only some questions were asked.")
        return
    output = {"run_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "site": args.site, "results": results}
    (ROOT / "data" / "eval_results.json").write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n")
    if args.site == LIVE_SITE:
        file = ROOT / "data" / "eval_history.json"
        history = json.loads(file.read_text())
        history.append({"run_at": output["run_at"], "passed": sum(r["passed"] for r in results), "total": len(results)})
        file.write_text(json.dumps(history, indent=2) + "\n")


if __name__ == "__main__":
    main()
