"""Runs the whole pipeline: fetch -> compute -> check -> compare -> save.

From the project folder:
    python pipeline/run.py                 download everything, calculate and print (about 15 minutes)
    python pipeline/run.py --show TITAN    also print one company in full
    python pipeline/run.py --save          also save to the database. Runs every weekend
    python pipeline/run.py --prices --save only new prices, a few minutes. Runs every weekday
    python pipeline/run.py --only TITAN TCS   just these and their hand-made peers, never saved
"""

import argparse
import sys
from collections import Counter
from datetime import datetime, timezone

import compute
import dcf
import fetch
import peers
import quality
from universe import COMPANIES, EXCLUDED, PEER_ONLY, TIER_2, UNIVERSE, UNSORTED, line_of_business

# Fewer than this means something went badly wrong, so nothing is saved.
MAX_HAND_MADE_MISSING = 3  # missing hand-picked companies or peers would shift fair values
MIN_SHARE = 0.85  # of all companies

# With peers found by rule, a fair value far from the price says more about the peers than about
# the share. Over 2 times the price, or under half of it, gets a warning. Past 3 it isn't shown.
FAR_FROM_PRICE = 2
TOO_FAR = 3

INDEX = "^NSEI"  # NSE's index of its largest companies, to measure how risky each share is


# --- Printing -----------------------------------------------------------------


def number(value, decimals=1):
    return "-" if value is None else f"{value:,.{decimals}f}"


def percent(value):
    return "-" if value is None else f"{value * 100:.1f}%"


def print_table(headers, rows):
    """Prints rows in columns: first column to the left, the rest to the right."""
    widths = [max(len(str(r[i])) for r in [headers, *rows]) for i in range(len(headers))]
    for row in [headers, *rows]:
        cells = [str(c).ljust(w) if i == 0 else str(c).rjust(w)
                 for i, (c, w) in enumerate(zip(row, widths))]
        print("  ".join(cells))


def print_ratios(results):
    """The hand-picked companies only. The rest would fill the screen: use --show for one."""
    print("\nLATEST YEAR RATIOS (x = times)")
    rows = []
    for ticker in COMPANIES:
        if ticker in results and COMPANIES[ticker]["kind"] == "company":
            r = results[ticker]["ratios"][-1]
            rows.append([
                ticker, r["fiscal_year"], percent(r["revenue_growth"]), percent(r["pat_growth"]),
                percent(r["ebitda_margin"]), percent(r["net_margin"]), percent(r["roe"]),
                percent(r["roce"]), number(r["debt_to_equity"], 2), percent(r["fcf_margin"]),
                number(r["asset_turnover"], 2),
            ])
    print_table(["Ticker", "FY", "Rev gr", "PAT gr", "EBITDA m", "Net m", "ROE", "ROCE",
                 "D/E x", "FCF m", "Asset t x"], rows)

    print("\nBANKS AND NBFCS")
    rows = []
    for ticker in COMPANIES:
        if ticker in results and COMPANIES[ticker]["kind"] != "company":
            r = results[ticker]["ratios"][-1]
            rows.append([
                ticker, r["fiscal_year"], percent(r["nii_growth"]), percent(r["loan_growth"]),
                percent(r["pat_growth"]), percent(r["nim"]), percent(r["roa"]), percent(r["roe"]),
                percent(r["equity_to_assets"]),
            ])
    print_table(["Ticker", "FY", "NII gr", "Loan gr", "PAT gr", "NIM", "ROA", "ROE", "Equity/assets"], rows)


def print_valuations(results, valuations):
    print("\nVALUATION (Rs per share; P/E on the last four quarters)")
    rows = []
    for ticker, v in valuations.items():
        if ticker not in COMPANIES:
            continue
        s = results[ticker]["snapshot"]
        rows.append([
            ticker, number(s["price"]), number(s["pe"]), number(v["peer_median_pe"]),
            number(s["ev_ebitda"]), number(v.get("peer_median_ev_ebitda")), number(s["pb"]),
            number(v["fair_value_low"], 0), number(v["fair_value_mid"], 0), number(v["fair_value_high"], 0),
        ])
    print_table(["Ticker", "Price", "P/E", "Peer P/E", "EV/EBITDA", "Peer EV/E", "P/B",
                 "Fair low", "Fair mid", "Fair high"], rows)


def print_dcfs(dcfs, results):
    print("\nDCF (Rs per share)")
    rows = [
        [ticker, number(results[ticker]["snapshot"]["price"]), number(d["beta"], 2), percent(d["discount_rate"]),
         number(d["base_profit_cr"], 0), percent(d["return_on_capital"]), percent(d["first_growth"]), number(d["value_low"], 0),
         number(d["value_mid"], 0), number(d["value_high"], 0), percent(d["growth_in_price"])]
        for ticker, d in dcfs.items() if d["value_mid"] and ticker in COMPANIES
    ]
    print_table(["Ticker", "Price", "Beta", "Disc.", "Profit", "Return", "Growth", "Low", "Mid", "High", "In price"], rows)
    for ticker, d in dcfs.items():
        if not d["value_mid"] and ticker in COMPANIES:
            print(f"{ticker}: {d['method_note']}")


def print_quality(verdicts):
    """What the quality gate decided, and why."""
    counts = Counter(verdict for verdict, _ in verdicts.values())
    print(f"\nQUALITY GATE: {counts['ok']} passed, {counts['marked']} passed with a warning, "
          f"{counts['hidden']} hidden")
    for wanted in (quality.HIDDEN, quality.MARKED):
        print(f"\n{wanted.upper()}")
        for ticker, (verdict, reasons) in sorted(verdicts.items()):
            if verdict == wanted:
                print(f"{ticker}: {' '.join(reasons)}")


def print_company(ticker, results, valuations, prices):
    company = results[ticker]
    years = company["financials"]
    print(f"\n{ticker} IN FULL (Rs crore)")
    lines = [name for name in years[0] if name.endswith("_cr")]
    print_table(["Line item", *[f"FY{y['fiscal_year']}" for y in years]],
                [[name, *[number(y.get(name), 0) for y in years]] for name in lines])
    print()
    ratios = company["ratios"]
    names = [name for name in ratios[0] if name not in ("ticker", "fiscal_year")]
    print_table(["Ratio", *[f"FY{r['fiscal_year']}" for r in ratios]],
                [[name, *[number(r[name], 3) for r in ratios]] for name in names])
    print()
    for name, value in {**company["snapshot"], **valuations.get(ticker, {})}.items():
        print(f"{name}: {round(value, 4) if isinstance(value, float) else value}")
    if prices:
        first, last = prices[0], prices[-1]
        print(f"price_history: {len(prices)} days, from {number(first['close'])} on {first['date']} "
              f"to {number(last['close'])} on {last['date']}")
    for note in all_notes(ticker, results):
        print(f"note: {note}")


# --- The full run --------------------------------------------------------------


def compute_all(data, failures):
    """Every company's own numbers. Fair values come later: they need peers."""
    results = {}
    for ticker, raw in data.items():
        kind = UNIVERSE[ticker]["kind"]
        try:
            results[ticker] = compute.compute_company(raw) if kind == "company" else compute.compute_financial(raw, kind)
        except ValueError as error:
            failures[ticker] = str(error)
    return results


def get_prices(results):
    """Price history, corrected where Yahoo missed a split or bonus issue."""
    prices, splits = {}, {}
    # Extra peers are never researched, so they need no history.
    for ticker, history in fetch.fetch_prices([t for t in results if t not in PEER_ONLY]).items():
        company = results[ticker]
        days, fixed = compute.fix_splits(history["days"], history["splits"])
        prices[ticker], splits[ticker] = days, history["splits"]
        if not days:
            company["notes"].append("Yahoo returned no price history.")
        if fixed:  # then Yahoo's 52-week high and low are wrong too
            high, low = compute.high_low_52w(days)
            company["snapshot"].update(high_52w=high, low_52w=low)
            company["notes"].append(
                "Older prices corrected for a split or bonus issue that Yahoo missed."
            )
    return prices, splits


def check_quality(data, results, failures, prices, splits):
    """The verdict on every company: ok, marked or hidden, and the reasons."""
    newest = max(company["snapshot"]["as_of"] for company in results.values())
    verdicts = {}
    for ticker in {**COMPANIES, **TIER_2}:
        symbol = ticker.removesuffix(".NS")
        if symbol in EXCLUDED:
            verdicts[ticker] = quality.HIDDEN, [EXCLUDED[symbol]]
        elif ticker in UNSORTED:
            verdicts[ticker] = quality.HIDDEN, ["A financial company that isn't in a group in universe.py yet."]
        elif ticker in results:
            verdicts[ticker] = quality.check(
                data[ticker], results[ticker], UNIVERSE[ticker]["kind"], prices[ticker], splits[ticker], newest
            )
        elif not failures[ticker].startswith("download failed"):
            verdicts[ticker] = quality.HIDDEN, [f"Incomplete data: {failures[ticker]}."]
        # A failed download says nothing about the company, so last week's data stays.
    return verdicts


def find_peers(data, results, verdicts):
    """Peers for everyone who can be researched: hand-made in tier 1, found by rule in tier 2."""
    firms = {
        ticker: {
            "kind": UNIVERSE[ticker]["kind"],
            "sector": UNIVERSE[ticker]["sector"],
            "industry": line_of_business(ticker.removesuffix(".NS"), data[ticker]["industry"]),
            "market_cap_cr": results[ticker]["snapshot"]["market_cap_cr"],
        }
        for ticker, (verdict, _) in verdicts.items()
        if verdict != quality.HIDDEN
    }
    groups, reasons = {}, {}
    for ticker in firms:
        info = UNIVERSE[ticker]
        reasons[ticker] = info["no_valuation"]
        if info["tier"] == 1:  # a hidden company is no use as a peer either
            groups[ticker] = [p for p in info["peers"] if p in results and (p in firms or p in PEER_ONLY)]
            continue
        groups[ticker], close = peers.choose_peers(ticker, firms)
        if not close and not reasons[ticker]:
            reasons[ticker] = "No fair value from peers: too few listed companies are close in both business and size."
            if groups[ticker]:
                results[ticker]["notes"].append(
                    "Its peer group includes companies from the wider sector, so compare with care."
                )
    return groups, reasons


def value_all(results, groups, reasons, betas):
    """Fair values from peers, and a DCF for each company that isn't a bank, NBFC or insurer."""
    valuations, dcfs = {}, {}
    for ticker, group in groups.items():
        company, info = results[ticker], UNIVERSE[ticker]
        snapshots = [results[peer]["snapshot"] for peer in group if peer in results]
        ordinary = info["kind"] == "company"
        value = compute.compute_valuation if ordinary else compute.compute_financial_valuation
        valuations[ticker] = value(company, snapshots, reasons[ticker])
        middle, price = valuations[ticker]["fair_value_mid"], company["snapshot"]["price"]
        if info["tier"] == 2 and middle and not price / TOO_FAR <= middle <= price * TOO_FAR:
            valuations[ticker] = value(company, snapshots, (
                f"No fair value from peers: it came out more than {TOO_FAR} times the price or less than a "
                "third of it, so the peers are too different to compare."
            ))
        elif info["tier"] == 2 and middle and not price / FAR_FROM_PRICE <= middle <= price * FAR_FROM_PRICE:
            company.setdefault("notes", []).append(
                "The peer-based fair value is far from the price. That usually means its peers are "
                "too different to compare, not that the share is mispriced."
            )
        if ordinary:
            dcfs[ticker] = dcf.compute_dcf(company, betas[ticker], info["no_dcf"])
    return valuations, dcfs


def all_notes(ticker, results):
    """Every warning about a company: written by us, then found in its data."""
    info = UNIVERSE[ticker]
    ours = [info["caution"], info["no_valuation"]]
    return [note for note in ours if note] + results[ticker]["notes"]


def company_rows(data, results, verdicts, groups, reasons, betas):
    """One row for each company we have an opinion on. Hidden ones get a row too, so the site
    can say "X isn't in our coverage yet" by name."""
    rows = []
    for ticker, info in UNIVERSE.items():
        verdict, why = verdicts.get(ticker, (None, []))
        if ticker not in results and verdict != quality.HIDDEN:
            continue  # the download failed: leave last week's row alone
        raw = data.get(ticker, {})
        row = {
            "ticker": ticker,
            "name": info["name"],
            "sector": info["sector"],
            "kind": info["kind"],
            "tier": info["tier"],
            "industry": raw.get("industry"),
            "about": raw.get("about"),
            "covered": ticker in groups,
            "quality": verdict,
            "quality_reasons": why,
            "peer_group": groups.get(ticker, []),
            "notes": [],
            "inputs": None,
        }
        if ticker in groups or ticker in PEER_ONLY:
            row["notes"] = all_notes(ticker, results) + why
            row["inputs"] = {
                **results[ticker]["inputs"],
                "beta": betas.get(ticker),
                "no_valuation": reasons.get(ticker),
            }
        rows.append(row)
    return rows


def full_run(tickers):
    """Everything, for these tickers. Returns the tables to save, and what went wrong."""
    print(f"Downloading accounts for {len(tickers)} companies from Yahoo Finance...")
    data, failures = fetch.fetch_all(tickers)
    results = compute_all(data, failures)
    print("Downloading prices...")
    prices, splits = get_prices(results)
    index_days = fetch.fetch_prices([INDEX])[INDEX]["days"]
    betas = {ticker: dcf.beta(days, index_days) for ticker, days in prices.items()}
    return data, failures, results, prices, splits, betas


def make_tables(data, results, prices, verdicts, groups, reasons, betas, valuations, dcfs):
    """Arranges the results as rows for each database table."""
    fetched_at = datetime.now(timezone.utc)
    shown = [ticker for ticker in results if ticker in groups or ticker in PEER_ONLY]
    return {
        "companies": company_rows(data, results, verdicts, groups, reasons, betas),
        "snapshots": [results[ticker]["snapshot"] for ticker in shown],
        "financials": [
            # period_end is only needed for calculating, so it isn't saved.
            {**{k: v for k, v in year.items() if k != "period_end"}, "fetched_at": fetched_at}
            for ticker in shown
            for year in results[ticker]["financials"]
        ],
        "ratios": [year for ticker in shown for year in results[ticker]["ratios"]],
        "valuation": list(valuations.values()),
        "dcf": list(dcfs.values()),
        "price_history": [
            {"ticker": ticker, "date": day["date"], "close": day["close"]}
            for ticker in groups
            for day in prices[ticker]
        ],
    }


def is_enough(results):
    """Did enough of it work to be worth saving?"""
    by_hand = [t for t in {**COMPANIES, **PEER_ONLY} if t not in results]
    return len(by_hand) <= MAX_HAND_MADE_MISSING and len(results) >= MIN_SHARE * len(UNIVERSE)


# --- The daily run: new prices, last week's accounts ------------------------------


def new_snapshot(ticker, saved, latest):
    """Today's prices with the saved accounts. The weekly run works out the 52-week range
    afresh. In between, only a new high or low changes it."""
    day = latest["days"][-1]
    recent = [d for d in latest["days"] if d["date"] > saved["as_of"]]
    return compute.make_snapshot(
        ticker, day["date"], day["close"],
        max([saved["high_52w"], *[d["high"] for d in recent]]),
        min([saved["low_52w"], *[d["low"] for d in recent]]),
        saved["inputs"],
    )


def needs_full_refresh(saved, latest):
    """A split changes every past price and the share count, so new prices alone would be
    wrong. A fall of a third in a day usually means one Yahoo hasn't listed yet."""
    if latest["splits"]:
        return True
    before = [saved["price"], *[d["close"] for d in latest["days"] if d["date"] > saved["as_of"]]]
    return any(b < a * 0.67 for a, b in zip(before, before[1:]))


def daily_run(saved):
    """Returns (tables, failures, tickers left for the weekend)."""
    latest = fetch.fetch_latest(saved)
    results, failures, waiting = {}, {}, []
    for ticker, company in saved.items():
        if ticker not in latest:
            failures[ticker] = "no new price"
        elif needs_full_refresh(company, latest[ticker]):
            waiting.append(ticker)
        else:
            results[ticker] = {
                "snapshot": new_snapshot(ticker, company, latest[ticker]),
                "financials": company["financials"],
                "inputs": company["inputs"],
            }
    groups = {t: saved[t]["peer_group"] for t in results if saved[t]["covered"]}
    reasons = {t: saved[t]["inputs"]["no_valuation"] for t in groups}
    betas = {t: saved[t]["inputs"]["beta"] for t in groups}
    valuations, dcfs = value_all(results, groups, reasons, betas)
    return {
        "snapshots": [company["snapshot"] for company in results.values()],
        "valuation": list(valuations.values()),
        "dcf": list(dcfs.values()),
        "price_history": [
            {"ticker": ticker, "date": day["date"], "close": day["close"]}
            for ticker in groups
            for day in latest[ticker]["days"]
        ],
    }, failures, waiting


# --- Running it -------------------------------------------------------------------


def run_prices(options):
    import load

    started_at = datetime.now(timezone.utc)
    saved = load.read_saved()
    print(f"Downloading new prices for {len(saved)} companies...")
    tables, failures, waiting = daily_run(saved)
    updated = len(tables["snapshots"])
    print(f"Done in {(datetime.now(timezone.utc) - started_at).seconds} seconds. {updated} updated.")
    for ticker, reason in failures.items():
        print(f"{ticker}: {reason}")
    for ticker in waiting:
        print(f"{ticker}: split its shares or fell sharply, so it keeps its last figures until the next full run")
    enough = updated >= MIN_SHARE * len(saved)
    if options.save:
        load.save(tables if enough else {}, {
            "started_at": started_at,
            "finished_at": datetime.now(timezone.utc),
            "status": "failed" if not enough else "partial" if failures or waiting else "ok",
            "tickers_ok": updated,
            "tickers_failed": len(failures) + len(waiting),
            "notes": "Prices only. " + "; ".join(
                [f"{t}: {why}" for t, why in failures.items()] + [f"{t}: waiting for a full run" for t in waiting]
            ),
        })
        print("Saved to the database." if enough else "Logged as failed.")
    if not enough:
        sys.exit(f"Too much is missing: only {updated} of {len(saved)} companies have a new price.")


def main():
    parser = argparse.ArgumentParser(description="NiftyLens data pipeline")
    parser.add_argument("--save", action="store_true", help="save to the database")
    parser.add_argument("--prices", action="store_true", help="only new prices, on the saved accounts")
    parser.add_argument("--show", metavar="TICKER", help="print one company in full")
    parser.add_argument("--only", metavar="TICKER", nargs="+", help="just these companies, never saved")
    options = parser.parse_args()

    if options.prices:
        return run_prices(options)
    if options.save:
        import load  # only needed when saving

        load.database_url()  # stop now, not after the download, if it's missing

    tickers = list(UNIVERSE)
    if options.only:
        chosen = [t.upper().removesuffix(".NS") + ".NS" for t in options.only]
        tickers = list(dict.fromkeys(t for c in chosen for t in [c, *UNIVERSE[c]["peers"]]))

    started_at = datetime.now(timezone.utc)
    data, failures, results, prices, splits, betas = full_run(tickers)
    failures.update({t: "not asked for" for t in UNIVERSE if t not in tickers})
    verdicts = check_quality(data, results, failures, prices, splits)
    if options.only:
        verdicts = {t: v for t, v in verdicts.items() if t in tickers}
        failures = {t: why for t, why in failures.items() if t in tickers}
    groups, reasons = find_peers(data, results, verdicts)
    valuations, dcfs = value_all(results, groups, reasons, betas)
    finished_at = datetime.now(timezone.utc)

    print(f"Done in {(finished_at - started_at).seconds // 60} minutes. {len(results)} of {len(tickers)} could be read.")
    downloads = {t: why for t, why in failures.items() if why.startswith("download failed")}
    if downloads:
        print("\nFAILED DOWNLOADS (these keep last week's data)")
        for ticker, reason in downloads.items():
            print(f"{ticker}: {reason}")

    print_ratios(results)
    print_valuations(results, valuations)
    print_dcfs(dcfs, results)
    print_quality(verdicts)

    if options.show:
        ticker = options.show.upper().removesuffix(".NS") + ".NS"
        if ticker in results:
            print_company(ticker, results, valuations, prices.get(ticker))
        else:
            print(f"\n{ticker} has no results.")

    enough = is_enough(results)
    if options.save and not options.only:
        hidden = {t: " ".join(why) for t, (verdict, why) in verdicts.items() if verdict == quality.HIDDEN}
        tables = make_tables(data, results, prices, verdicts, groups, reasons, betas, valuations, dcfs)
        load.save(
            tables if enough else {},  # keep the last good data, but record the failure
            {
                "started_at": started_at,
                "finished_at": finished_at,
                "status": "failed" if not enough else "partial" if downloads else "ok",
                "tickers_ok": len(groups),
                "tickers_failed": len(hidden) + len(downloads),
                "notes": "; ".join(f"{t}: {why}" for t, why in {**downloads, **hidden}.items()),
            },
            listed=list(UNIVERSE) if enough else None,
        )
        print("\nSaved to the database." if enough else "\nLogged as failed.")
    else:
        print("\nNot saved.")

    if not enough and not options.only:
        sys.exit(f"Too much is missing: only {len(results)} of {len(UNIVERSE)} companies could be read.")


if __name__ == "__main__":
    main()
