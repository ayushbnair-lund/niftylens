"""Checks for the company list and the daily price run."""

from datetime import date

import compute
import run
import universe

D = date


def test_the_list_has_no_typos():
    known = set(universe.UNIVERSE)
    assert all(peer in known for info in universe.COMPANIES.values() for peer in info["peers"])
    symbols = {t.removesuffix(".NS") for t in known}
    for group in (universe.BANKS, universe.NBFCS, universe.INSURERS, universe.FEE_EARNERS, set(universe.EXCLUDED),
                  set(universe._CAUTIONS), set(universe._NO_DCF), set(universe._NO_VALUATION), set(universe._NAMES)):
        assert group <= symbols
    assert not universe.UNSORTED  # every financial company is in a group


def test_names_are_tidied():
    assert universe.tidy("Dixon Technologies (India) Ltd.") == "Dixon Technologies"
    assert universe.tidy("ICICI Lombard General Insurance Company Ltd.") == "ICICI Lombard General Insurance"


def saved():
    return {"price": 100, "as_of": D(2026, 12, 22), "high_52w": 120, "low_52w": 80, "inputs": {
        "eps": 5, "shares_cr": 10, "equity_cr": 500, "usable_ebitda_cr": 100, "net_debt_cr": 200, "dividend_per_share": 2}}


def day(n, close, high=None, low=None):
    return {"date": D(2026, 12, n), "open": close, "high": high or close, "low": low or close, "close": close}


def test_new_price_on_saved_accounts():
    latest = {"days": [day(21, 90, high=500), day(22, 100), day(23, 110, high=125)], "splits": []}
    snapshot = run.new_snapshot("X.NS", saved(), latest)
    assert snapshot["pe"] == 22 and snapshot["market_cap_cr"] == 1100 and snapshot["pb"] == 2.2
    assert snapshot["ev_ebitda"] == 13
    # The high of 500 was before the last saved day, so the weekly run had already seen it.
    assert (snapshot["high_52w"], snapshot["low_52w"]) == (125, 80)


def test_the_daily_run_leaves_splits_for_the_full_run():
    assert run.needs_full_refresh(saved(), {"days": [day(23, 50)], "splits": []})
    assert run.needs_full_refresh(saved(), {"days": [day(23, 99)], "splits": [(D(2026, 12, 23), 5)]})
    assert not run.needs_full_refresh(saved(), {"days": [day(23, 75)], "splits": []})


def test_weekly_and_daily_multiples_come_from_the_same_formula():
    row = compute.make_snapshot("X.NS", D(2026, 12, 23), 110, 125, 80, saved()["inputs"])
    assert row["pe"] == 22 and row["dividend_yield"] == 2 / 110


def test_a_fair_value_far_from_the_price_is_flagged_then_left_out():
    def fair_value(ticker, eps):
        # Three peers at a P/E of 20, so the fair value is 20 times the profit per share.
        peer = {"snapshot": {"pe": 20, "ev_ebitda": None, "pb": None}}
        company = {
            "snapshot": {"ticker": ticker, "as_of": D(2026, 12, 23), "price": 100},
            "financials": [{"fiscal_year": 2026}],
            "inputs": {**saved()["inputs"], "eps": eps, "usable_ebitda_cr": None},
            "notes": [],
        }
        results = {ticker: company, "A": peer, "B": peer, "C": peer}
        real, run.dcf.compute_dcf = run.dcf.compute_dcf, lambda *_: None  # not what is tested here
        try:
            values, _ = run.value_all(results, {ticker: ["A", "B", "C"]}, {ticker: None}, {ticker: 1})
        finally:
            run.dcf.compute_dcf = real
        return values[ticker]["fair_value_mid"], len(company["notes"])

    assert fair_value("ACC.NS", 5) == (100, 0)
    assert fair_value("ACC.NS", 11) == (220, 1)  # 2.2 times the price: shown with a warning
    assert fair_value("ACC.NS", 16) == (None, 0)  # 3.2 times: not shown
    assert fair_value("TITAN.NS", 16) == (320, 0)  # its peers were picked by hand
