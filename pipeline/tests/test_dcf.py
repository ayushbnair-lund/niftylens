"""Checks for dcf.py. Expected values are worked out by hand."""

from datetime import date, timedelta

import pytest

import dcf


def test_no_growth_is_worth_profit_divided_by_discount_rate():
    # Rs 100 a year for ever at 10% is worth Rs 1,000. Less Rs 200 debt, over 10 shares: Rs 80.
    assert dcf.value_per_share(100, 0.20, 0, 0.10, 0, 200, 10) == pytest.approx(80)


def test_steady_growth_matches_the_value_driver_formula():
    # Growing 5% on a 20% return needs 25% of profit. Next year: 105 x 75% / (10% - 5%) = 1,575.
    assert dcf.value_per_share(100, 0.20, 0.05, 0.10, 0.05, 0, 1) == pytest.approx(1575)


def test_growth_adds_nothing_when_the_return_only_matches_the_discount_rate():
    # A basic law of valuation: 100 / 10% = 1,000, however fast it grows.
    for growth in (0, 0.05, 0.10):
        value = dcf.value_per_share(100 / (1 + growth), 0.10, growth, 0.10, 0.04, 0, 1)
        assert value == pytest.approx(1000)


def test_new_investment_earns_at_least_the_discount_rate():
    # A 4% return on today's capital doesn't mean growing makes the company worth less.
    assert dcf.value_per_share(100, 0.04, 0, 0.10, 0, 0, 1) == pytest.approx(1000)
    assert dcf.value_per_share(100 / 1.05, 0.04, 0.05, 0.10, 0.04, 0, 1) == pytest.approx(1000)


def test_growth_slides_from_year_6_to_year_10():
    path = dcf.growth_path(0.15, 0.05)
    assert path == pytest.approx([0.15] * 5 + [0.13, 0.11, 0.09, 0.07, 0.05])


def test_growth_in_price_undoes_the_calculation():
    value = lambda g: dcf.value_per_share(100, 0.30, g, 0.11, 0.045, 300, 20)
    assert dcf.growth_in_price(value(0.123), 0.10, value) == pytest.approx(0.123)
    assert dcf.growth_in_price(1e9, 0.10, value) is None


def test_beta():
    start = date(2025, 1, 1)
    index, share, level, price = [], [], 100.0, 100.0
    for i in range(600):  # the share always moves twice as much as the index, week by week
        if i % 5 == 0 and i:
            move = 0.02 if (i // 5) % 2 else -0.01
            level, price = level * (1 + move), price * (1 + 2 * move)
        index.append({"date": start + timedelta(days=i), "close": level})
        share.append({"date": start + timedelta(days=i), "close": price})
    assert dcf.beta(share, index) == pytest.approx(2 / 3 * 2 + 1 / 3)  # pulled towards 1
    assert dcf.beta(share[:100], index) is None


def test_discount_rate():
    assert dcf.cost_of_equity(1) == pytest.approx(0.0533 + 0.0708)
    # Half shares at 12%, half loans at 8.2% before tax and 6.13606% after.
    assert dcf.wacc(0.12, 500, 500) == pytest.approx(0.0906803)


def test_first_growth_is_kept_within_limits():
    years = lambda last: [{"fiscal_year": 2023, "revenue_cr": 100}, {"fiscal_year": 2026, "revenue_cr": last}]
    assert dcf.first_growth(years(133.1), 0.30) == pytest.approx(0.10)
    assert dcf.first_growth(years(400), 0.30) == 0.15
    assert dcf.first_growth(years(80), 0.30) == 0.03
    assert dcf.first_growth(years(133.1), 0.08) == 0.08  # can't outgrow its return on capital


def test_profit_and_return_leave_out_one_off_gains():
    latest = {"ebit_cr": 1100, "total_assets_cr": 5000, "current_liabilities_cr": 1000}
    profit = dcf.base_profit(latest, one_off_cr=100)
    assert profit == pytest.approx(748.3)  # 1,000 less 25.17% tax
    assert dcf.return_on_capital(profit, latest) == pytest.approx(748.3 / 4000)


def test_terminal_growth_stays_below_the_risk_free_rate():
    assert dcf.TERMINAL_GROWTH + dcf.TERMINAL_STEP < dcf.RISK_FREE
