"""Tests for compute.py. Run from the project folder with:

    python -m pytest pipeline

Expected answers were worked out by hand. Where a test says "Titan", the inputs
are Titan's FY2026 and FY2025 accounts in Rs crore.
"""

from datetime import date

import pytest
from pytest import approx

import compute as c

# --- The formulas in CLAUDE.md ------------------------------------------------


def test_ebitda_titan():
    assert c.ebitda(ebit=7981, depreciation=826) == 8807


def test_ebitda_margin_titan():
    assert c.ebitda_margin(8807, 87584) == approx(0.1006, abs=0.0001)


def test_net_margin_titan():
    assert c.net_margin(5073, 87584) == approx(0.0579, abs=0.0001)


def test_roe_uses_average_equity_titan():
    # Average equity = (15703 + 11624) / 2 = 13663.5
    assert c.roe(5073, 15703, 11624) == approx(0.3713, abs=0.0001)


def test_roce_titan():
    # Capital employed = 60561 - 39793 = 20768
    assert c.roce(7981, 60561, 39793) == approx(0.3843, abs=0.0001)


def test_debt_to_equity():
    assert c.debt_to_equity(300, 200) == 1.5


def test_free_cash_flow_and_margin_titan():
    assert c.free_cash_flow(cfo=5590, capex=902) == 4688
    assert c.fcf_margin(4688, 87584) == approx(0.0535, abs=0.0001)


def test_growth():
    assert c.growth(120, 100) == approx(0.20)
    assert c.growth(80, 100) == approx(-0.20)


def test_asset_turnover_uses_average_assets_titan():
    # Average assets = (60561 + 40647) / 2 = 50604
    assert c.asset_turnover(87584, 60561, 40647) == approx(1.7308, abs=0.0001)


# --- When there is no sensible answer, we say so --------------------------------


def test_missing_numbers_give_none():
    assert c.roe(100, 500, None) is None
    assert c.growth(100, None) is None
    assert c.asset_turnover(100, 500, None) is None


def test_zero_or_negative_divisors_give_none():
    assert c.net_margin(10, 0) is None
    assert c.growth(50, -20) is None  # from loss to profit: no growth rate
    assert c.debt_to_equity(100, -50) is None  # negative equity
    assert c.multiple(1000, -50) is None  # no P/E for a loss


def test_losses_still_give_a_negative_margin():
    assert c.net_margin(-10, 100) == -0.1


# --- Multiples ------------------------------------------------------------------


def test_one_off_gains_are_removed():
    # Hindustan Unilever: 15062 reported, 10868 without its demerger gain.
    assert c.without_one_offs(15062, 10868) == 10868


def test_small_differences_are_left_alone():
    assert c.without_one_offs(110, 100) == 110


def test_losses_and_missing_figures_are_left_alone():
    assert c.without_one_offs(-50, -20) == -50
    assert c.without_one_offs(100, None) == 100


def test_profit_that_is_only_a_one_off_becomes_a_loss():
    assert c.without_one_offs(36955, -22296) == -22296


def quarters(*days, profit=10):
    return [{"period_end": day, "net_income": profit} for day in days]


def test_last_four_quarters_are_added_up():
    four = quarters(date(2026, 9, 30), date(2026, 6, 30), date(2026, 3, 31), date(2025, 12, 31))
    assert c.last_four_quarters(four, "net_income") == 40


def test_a_gap_in_the_quarters_gives_none():
    gap = quarters(date(2026, 9, 30), date(2026, 6, 30), date(2025, 12, 31), date(2025, 6, 30))
    assert c.last_four_quarters(gap, "net_income") is None
    assert c.last_four_quarters(gap[:3], "net_income") is None


# --- Fair value -----------------------------------------------------------------


def test_peer_range():
    # Of 10, 20, 30, 40, 50 the quarter, half and three-quarter points are:
    assert c.peer_range([50, 10, 40, 20, 30]) == (20, 30, 40)
    # Between two values, go part of the way: 25% of the way along 10,20,30,40.
    assert c.peer_range([10, 20, 30, 40]) == (17.5, 25, 32.5)


def test_loss_making_peers_are_skipped_and_three_are_needed():
    assert c.peer_range([10, None, 20, 30]) == (15, 20, 25)
    assert c.peer_range([10, None, 20]) is None


def test_fair_value_from_pe():
    assert c.fair_values_from_pe((20, 30, 40), eps=5) == (100, 150, 200)
    assert c.fair_values_from_pe((20, 30, 40), eps=-5) is None


def test_fair_value_from_ev_ebitda():
    # (10 x 100 - 200) / 4 = 200, then (12 x 100 - 200) / 4 = 250, and so on.
    assert c.fair_values_from_ev_ebitda((10, 12, 14), 100, 200, 4) == (200, 250, 300)


def test_net_cash_adds_to_fair_value():
    assert c.net_debt(total_debt=50, cash=250) == -200
    assert c.fair_values_from_ev_ebitda((10, 12, 14), 100, -200, 4) == (300, 350, 400)


def test_ev_ebitda_is_not_used_when_debt_wipes_out_the_value():
    assert c.fair_values_from_ev_ebitda((1, 12, 14), 100, 200, 4) is None


def test_the_two_methods_are_averaged():
    assert c.combine((100, 150, 200), (200, 250, 300)) == (150, 200, 250)
    assert c.combine(None, (200, 250, 300)) == (200, 250, 300)
    assert c.combine(None, None) is None


# --- Currency -------------------------------------------------------------------


def test_currency_check():
    assert c.in_dollars("INR", 79, 78, 90) is False
    # HCLTech: labelled USD, but profit per share matches the rupee EPS.
    assert c.in_dollars("USD", 67.7, 67.6, 90) is False
    # Infosys: only matches after converting. 0.82 x 90 = 73.8, close to 75.1.
    assert c.in_dollars("USD", 0.82, 75.1, 90) is True


def test_unclear_currency_is_an_error():
    with pytest.raises(ValueError):
        c.in_dollars("USD", 5, 75, 90)
    with pytest.raises(ValueError):
        c.in_dollars("USD", None, 75, 90)


# --- Price history ---------------------------------------------------------------


def price_days(*prices):
    """Days in January 2026 where open, high, low and close are all the same."""
    return [
        {"date": date(2026, 1, i), "open": p, "high": p, "low": p, "close": p}
        for i, p in enumerate(prices, start=1)
    ]


def test_missed_split_is_corrected():
    # Like Trent: a 1.5-for-1 split where only the later prices were adjusted.
    days, fixed = c.fix_splits(price_days(300, 303, 202, 204), [(date(2026, 6, 4), 1.5)])
    assert fixed
    assert [d["close"] for d in days] == approx([200, 202, 202, 204])
    assert c.high_low_52w(days) == approx((204, 200))


def test_split_that_yahoo_already_handled_is_left_alone():
    days = price_days(200, 202, 202, 204)
    assert c.fix_splits(days, [(date(2026, 6, 4), 1.5)]) == (days, False)


def test_a_real_crash_is_left_alone():
    crash = price_days(300, 303, 202, 204)
    assert c.fix_splits(crash, []) == (crash, False)  # no split listed
    assert c.fix_splits(crash, [(date(2026, 6, 4), 2.0)]) == (crash, False)  # wrong ratio
    assert c.fix_splits(crash, [(date(2025, 6, 4), 1.5)]) == (crash, False)  # split was earlier


# --- A whole company, start to finish --------------------------------------------


def make_raw(**changes):
    """A made-up company with round numbers. 1 crore = 10,000,000."""
    cr = 10_000_000
    year = {
        "revenue": 1000 * cr, "ebit": 150 * cr, "depreciation": 50 * cr,
        "net_income": 100 * cr, "normalized_income": 100 * cr, "total_assets": 900 * cr,
        "current_liabilities": 300 * cr, "total_equity": 400 * cr,
        "total_debt": 250 * cr, "cash": 50 * cr, "shares": 10 * cr,
        "cfo": 120 * cr, "capex": -40 * cr, "normalized_ebitda": 200 * cr,
        "used_operating_revenue": False, "average_rate": 80, "closing_rate": 90,
    }
    raw = {
        "ticker": "TEST.NS", "as_of": date(2026, 12, 22), "price": 300,
        "shares": 10 * cr, "high_52w": 350, "low_52w": 200,
        "dividend_per_share": 6, "yahoo_eps": 12, "yahoo_pe": 25,
        "currency_label": "INR", "last_12m_rate": 85,
        "years": [
            {**year, "period_end": date(2025, 3, 31), "revenue": 800 * cr},
            {**year, "period_end": date(2026, 3, 31)},
        ],
        "quarters": [
            {"period_end": day, "net_income": 30 * cr, "normalized_income": 30 * cr}
            for day in (date(2026, 9, 30), date(2026, 6, 30), date(2026, 3, 31), date(2025, 12, 31))
        ],
    }
    return {**raw, **changes}


def test_whole_company():
    result = c.compute_company(make_raw())
    snapshot, ratios = result["snapshot"], result["ratios"][-1]

    assert result["financials"][-1]["ebitda_cr"] == approx(200)
    assert result["financials"][-1]["capex_cr"] == approx(40)  # stored as positive
    assert result["financials"][-1]["fcf_cr"] == approx(80)
    assert snapshot["market_cap_cr"] == approx(3000)
    assert snapshot["pe"] == approx(25)  # 300 / (120 crore / 10 crore shares)
    assert snapshot["pb"] == approx(7.5)
    assert snapshot["ev_ebitda"] == approx(16)  # (3000 + 250 - 50) / 200
    assert snapshot["dividend_yield"] == approx(0.02)
    assert ratios["revenue_growth"] == approx(0.25)
    assert ratios["roe"] == approx(0.25)
    assert ratios["roce"] == approx(0.25)
    assert result["notes"] == []


def test_a_one_off_year_gets_a_warning_but_ratios_stay_as_reported():
    raw = make_raw()
    raw["years"][-1]["normalized_income"] = 50 * c.CRORE
    result = c.compute_company(raw)
    assert result["ratios"][-1]["net_margin"] == approx(0.10)
    assert any(note.startswith("FY2026 profit includes") for note in result["notes"])


def test_first_year_has_no_growth_or_average_ratios():
    first = c.compute_company(make_raw())["ratios"][0]
    assert first["revenue_growth"] is None
    assert first["roe"] is None
    assert first["asset_turnover"] is None
    assert first["net_margin"] is not None


def test_no_growth_across_a_missing_year():
    raw = make_raw()
    raw["years"][0]["period_end"] = date(2024, 3, 31)
    assert c.compute_company(raw)["ratios"][-1]["revenue_growth"] is None


def test_dollar_accounts_use_the_right_exchange_rates():
    # 120 crore dollars / 10 crore shares = $12 a share. At 85 that is Rs 1020.
    result = c.compute_company(make_raw(currency_label="USD", yahoo_eps=1020, price=10200))
    latest = result["financials"][-1]
    assert latest["revenue_cr"] == approx(1000 * 80)  # average rate for the year
    assert latest["total_equity_cr"] == approx(400 * 90)  # rate on the last day
    assert result["snapshot"]["pe"] == approx(10)


def test_bonus_issue_uses_todays_share_count():
    # Shares doubled since year-end. Fair value must be per share today.
    result = c.compute_company(make_raw(shares=20 * c.CRORE, price=150, yahoo_eps=6))
    assert result["inputs"]["shares_cr"] == 20
    assert result["snapshot"]["market_cap_cr"] == approx(3000)
    assert result["snapshot"]["pe"] == approx(25)


def test_whole_valuation():
    company = c.compute_company(make_raw())
    peers = [{"pe": pe, "ev_ebitda": ev} for pe, ev in ((20, 10), (30, 12), (40, 14))]
    v = c.compute_valuation(company, peers)
    # P/E:       25, 30, 35 x EPS 12                     = 300, 360, 420
    # EV/EBITDA: (11, 12, 13 x 200 - net debt 200) / 10  = 200, 220, 240
    assert (v["peer_p25_pe"], v["peer_median_pe"], v["peer_p75_pe"]) == (25, 30, 35)
    assert v["fair_value_low"] == approx(250)
    assert v["fair_value_mid"] == approx(290)
    assert v["fair_value_high"] == approx(330)
    assert v["method_note"].startswith("Average of two methods")
    assert [m["name"] for m in v["by_method"]] == ["Peer P/E", "Peer EV/EBITDA"]
    assert [m["mid"] for m in v["by_method"]] == [approx(360), approx(220)]


def test_valuation_can_be_switched_off_with_a_reason():
    company = c.compute_company(make_raw())
    peers = [{"pe": 20, "ev_ebitda": 10}] * 3
    v = c.compute_valuation(company, peers, no_valuation="No comparable peers.")
    assert v["fair_value_mid"] is None
    assert v["peer_median_pe"] == 20
    assert v["by_method"] == []
    assert v["method_note"] == "No comparable peers."
