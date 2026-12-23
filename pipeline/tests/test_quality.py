"""Checks for the quality gate: each kind of bad data is caught, and good data passes."""

from datetime import date, timedelta

import pytest

import quality

TODAY = date(2026, 12, 23)


def good():
    """A company with nothing wrong. Each test breaks one thing."""
    raw = {
        "shares": 100,
        "yahoo_eps": 10,
        "years": [{"shares": 100, "net_income": 900, "total_equity": 5000}],
        "quarters": [{"period_end": end, "net_income": 250} for end in
                     (date(2026, 9, 30), date(2026, 6, 30), date(2026, 3, 31), date(2025, 12, 31))],
        "latest_equity": {"date": date(2026, 9, 30), "value": 5400},
    }
    company = {
        "snapshot": {"as_of": TODAY},
        "financials": [{"period_end": date(2026, 3, 31), "total_assets_cr": 90, "total_equity_cr": 50, "revenue_cr": 80}],
        "ratios": [{"ebitda_margin": 0.2}],
        "inputs": {"eps": 10},
        "notes": [],
    }
    days = [{"date": TODAY - timedelta(days=300 - n), "close": 100 + n % 3} for n in range(301)]
    return raw, company, days


def verdict(raw, company, days, kind="company", splits=(), newest=TODAY):
    return quality.check(raw, company, kind, days, splits, newest)


def test_good_data_passes():
    assert verdict(*good()) == ("ok", [])


def test_old_price_and_old_accounts():
    raw, company, days = good()
    assert verdict(raw, company, days, newest=TODAY + timedelta(days=8))[0] == "hidden"
    company["financials"][0]["period_end"] = date(2025, 9, 30)
    assert verdict(raw, company, days) == ("marked", ["Its latest full-year accounts are from September 2025."])
    company["financials"][0]["period_end"] = date(2025, 3, 31)
    assert verdict(raw, company, days)[0] == "hidden"


@pytest.mark.parametrize("line, value", [("total_assets_cr", 0), ("total_equity_cr", 91), ("revenue_cr", 0)])
def test_impossible_accounts(line, value):
    raw, company, days = good()
    company["financials"][0][line] = value
    assert verdict(raw, company, days)[0] == "hidden"


def test_operating_profit_above_sales():
    raw, company, days = good()
    company["ratios"][0]["ebitda_margin"] = 1.1
    assert verdict(raw, company, days)[0] == "hidden"


def test_a_lender_with_an_unbelievable_margin():
    raw, company, days = good()
    company["ratios"] = [{"nim": 0.001}]
    assert verdict(raw, company, days, kind="bank")[0] == "hidden"
    company["ratios"] = [{"nim": 0.03}]
    assert verdict(raw, company, days, kind="bank")[0] == "ok"
    company["ratios"] = [{"nim": None}]  # not available is fine: the page says so
    assert verdict(raw, company, days, kind="nbfc")[0] == "ok"


def test_half_the_shares_missing():
    raw, company, days = good()
    raw["shares"] = 50
    assert verdict(raw, company, days)[0] == "hidden"


def test_a_split_that_yahoo_has_not_counted_yet():
    raw, company, days = good()
    split = [(TODAY - timedelta(days=1), 5)]
    assert verdict(raw, company, days, splits=split)[0] == "hidden"
    raw["shares"] = 500  # now it has
    company["inputs"]["eps"] = raw["yahoo_eps"] = 2
    assert verdict(raw, company, days, splits=split)[0] == "ok"


def test_profit_per_share_is_doubted_only_when_last_year_disagrees_too():
    raw, company, days = good()
    raw["yahoo_eps"] = 3  # Yahoo is the odd one out: last year's was 9
    assert verdict(raw, company, days)[0] == "ok"
    raw["years"][0]["net_income"] = 300
    assert verdict(raw, company, days)[0] == "marked"


def test_a_company_that_was_split_up_or_grew():
    raw, company, days = good()
    raw["latest_equity"]["value"] = 2900
    assert verdict(raw, company, days)[0] == "hidden"
    raw["latest_equity"]["value"] = 8000
    result, reasons = verdict(raw, company, days)
    assert result == "marked" and "up 60%" in reasons[0]


def test_a_sudden_halving_of_the_price():
    raw, company, days = good()
    for day in days[:150]:
        day["close"] *= 2.5
    result, reasons = verdict(raw, company, days)
    assert result == "marked" and "fell 6" in reasons[0]


def test_a_company_that_listed_months_ago():
    raw, company, days = good()
    raw["quarters"] = raw["quarters"][:2]
    assert verdict(raw, company, days[-130:])[0] == "hidden"
    assert verdict(raw, company, days)[0] == "ok"
