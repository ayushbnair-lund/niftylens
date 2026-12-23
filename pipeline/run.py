"""Runs the whole pipeline: fetch -> compute -> load.

From the project folder:
    python pipeline/run.py               download, calculate and print results
    python pipeline/run.py --show TITAN  also print one company in full
    python pipeline/run.py --save        also save to the database
"""

import argparse
import sys
from datetime import datetime, timezone

import compute
import dcf
import fetch
from universe import ALL_TICKERS, COMPANIES, LENDERS, PEER_ONLY

# Fewer than this means something went badly wrong, so nothing is saved.
MIN_COMPANIES = 30
MIN_WITH_PEERS = len(ALL_TICKERS) - 3  # missing peers would shift medians and fair values

INDEX = "^NSEI"  # the Nifty 50, to measure how risky each share is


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
    print("\nLATEST YEAR RATIOS (x = times)")
    rows = []
    for ticker in COMPANIES:
        if ticker in results and ticker not in LENDERS:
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
        if ticker in results and ticker in LENDERS:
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
        for ticker, d in dcfs.items() if d["value_mid"]
    ]
    print_table(["Ticker", "Price", "Beta", "Disc.", "Profit", "Return", "Growth", "Low", "Mid", "High", "In price"], rows)
    for ticker, d in dcfs.items():
        if not d["value_mid"]:
            print(f"{ticker}: {d['method_note']}")


def print_company(ticker, results, valuations, prices):
    company = results[ticker]
    years = company["financials"]
    print(f"\n{ticker} IN FULL (Rs crore)")
    lines = [name for name in years[0] if name.endswith("_cr")]
    print_table(["Line item", *[f"FY{y['fiscal_year']}" for y in years]],
                [[name, *[number(y[name], 0) for y in years]] for name in lines])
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


# --- The pipeline -------------------------------------------------------------


def compute_all(data, failures):
    """Calculates every company, then values the ones users can research."""
    results = {}
    for ticker, raw in data.items():
        try:
            calculate = compute.compute_lender if ticker in LENDERS else compute.compute_company
            results[ticker] = calculate(raw)
        except ValueError as error:
            failures[ticker] = str(error)

    valuations = {}
    for ticker, info in COMPANIES.items():
        if ticker in results:
            # Peers that failed are simply left out of the comparison.
            peers = [results[p]["snapshot"] for p in info["peers"] if p in results]
            value = compute.compute_lender_valuation if ticker in LENDERS else compute.compute_valuation
            valuations[ticker] = value(
                results[ticker], peers, info["no_valuation"]
            )
    return results, valuations


def get_prices(results, tickers):
    """Price history, corrected where Yahoo missed a split or bonus issue."""
    prices = {}
    for ticker, history in fetch.fetch_prices(tickers).items():
        company = results[ticker]
        days, fixed = compute.fix_splits(history["days"], history["splits"])
        prices[ticker] = days
        if not days:
            company["notes"].append("Yahoo returned no price history.")
        if fixed:  # then Yahoo's 52-week high and low are wrong too
            high, low = compute.high_low_52w(days)
            company["snapshot"].update(high_52w=high, low_52w=low)
            company["notes"].append(
                "Older prices corrected for a split or bonus issue that Yahoo missed."
            )
    return prices


def compute_dcfs(results, prices, index_days):
    """A DCF for each company users can research, except banks and NBFCs."""
    return {
        ticker: dcf.compute_dcf(results[ticker], days, index_days, COMPANIES[ticker]["no_dcf"])
        for ticker, days in prices.items()
        if ticker not in LENDERS
    }


def all_notes(ticker, results):
    """Every warning about a company: written by us, then found in its data."""
    info = COMPANIES.get(ticker, {})
    ours = [info.get("caution"), info.get("no_valuation")]
    return [note for note in ours if note] + results[ticker]["notes"]


def make_tables(data, results, valuations, prices, dcfs):
    """Arranges the results as rows for each database table."""
    fetched_at = datetime.now(timezone.utc)
    return {
        "companies": [
            {
                "ticker": ticker,
                "name": info["name"],
                "sector": info["sector"],
                "kind": info["kind"],
                "industry": data[ticker]["industry"],
                "about": data[ticker]["about"],
                "peer_group": [p for p in info.get("peers", []) if p in results],
                "notes": all_notes(ticker, results),
            }
            for ticker, info in {**COMPANIES, **PEER_ONLY}.items()
            if ticker in results
        ],
        "snapshots": [r["snapshot"] for r in results.values()],
        "financials": [
            # period_end is only needed for calculating, so it isn't saved.
            {**{k: v for k, v in year.items() if k != "period_end"}, "fetched_at": fetched_at}
            for r in results.values()
            for year in r["financials"]
        ],
        "ratios": [year for r in results.values() for year in r["ratios"]],
        "valuation": list(valuations.values()),
        "dcf": list(dcfs.values()),
        "price_history": [
            {"ticker": ticker, "date": day["date"], "close": day["close"]}
            for ticker, days in prices.items()
            for day in days
        ],
    }


def main():
    parser = argparse.ArgumentParser(description="NiftyLens data pipeline")
    parser.add_argument("--save", action="store_true", help="save to the database")
    parser.add_argument("--show", metavar="TICKER", help="print one company in full")
    options = parser.parse_args()

    if options.save:
        import load  # only needed when saving

        load.database_url()  # stop now, not after the download, if it's missing

    started_at = datetime.now(timezone.utc)
    print(f"Downloading {len(ALL_TICKERS)} companies from Yahoo Finance...")
    data, failures = fetch.fetch_all(ALL_TICKERS)
    results, valuations = compute_all(data, failures)
    # Price history is only for companies users can research, not extra peers.
    prices = get_prices(results, list(valuations))
    index_days = fetch.fetch_prices([INDEX])[INDEX]["days"]
    dcfs = compute_dcfs(results, prices, index_days)
    finished_at = datetime.now(timezone.utc)

    ok = [t for t in COMPANIES if t in results]
    print(f"Done in {(finished_at - started_at).seconds} seconds. "
          f"{len(ok)} of {len(COMPANIES)} companies and "
          f"{len(results) - len(ok)} of {len(PEER_ONLY)} extra peers are usable.")
    print("\nDROPPED")
    for ticker, reason in failures.items():
        print(f"{ticker}: {reason}")
    if not failures:
        print("none")

    print_ratios(results)
    print_valuations(results, valuations)
    print_dcfs(dcfs, results)

    print("\nTHINGS TO KNOW")
    for ticker in ok:
        for note in all_notes(ticker, results):
            print(f"{ticker}: {note}")

    if options.show:
        ticker = options.show.upper().removesuffix(".NS") + ".NS"
        if ticker in results:
            print_company(ticker, results, valuations, prices.get(ticker))
        else:
            print(f"\n{ticker} has no results.")

    enough = len(ok) >= MIN_COMPANIES and len(results) >= MIN_WITH_PEERS
    if options.save:
        tables = make_tables(data, results, valuations, prices, dcfs)
        if not enough:  # keep yesterday's good data, but record the failure
            tables = {name: [] for name in tables}
        load.save(tables, {
            "started_at": started_at,
            "finished_at": finished_at,
            "status": "failed" if not enough else "partial" if failures else "ok",
            "tickers_ok": len(results),
            "tickers_failed": len(failures),
            "notes": "; ".join(f"{t}: {reason}" for t, reason in failures.items()),
        })
        print("\nSaved to the database." if enough else "\nLogged as failed.")
    else:
        print("\nNot saved. Add --save once the database is set up.")

    if not enough:
        sys.exit(f"Too much is missing: {len(ok)} companies worked (need {MIN_COMPANIES}), "
                 f"or {len(results)} with peers (need {MIN_WITH_PEERS}).")


if __name__ == "__main__":
    main()
