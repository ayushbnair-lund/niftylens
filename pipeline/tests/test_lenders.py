"""Checks for the bank and NBFC part of compute.py, worked out by hand."""

from datetime import date

import pytest

import compute

CR = compute.CRORE


def year(end, income, expense, profit, assets, equity, loans):
    return {
        "period_end": date(end, 3, 31), "interest_income": income * CR, "interest_expense": expense * CR,
        "net_income": profit * CR, "total_assets": assets * CR, "total_equity": equity * CR,
        "total_debt": 100 * CR, "loans": loans * CR, "shares": 10 * CR, "normalized_income": None,
    }


def bank(quarters=()):
    return {
        "ticker": "BANK.NS", "as_of": date(2026, 12, 23), "price": 150, "shares": 10 * CR,
        "yahoo_eps": 12, "currency_label": "INR", "dividend_per_share": 3, "high_52w": 200, "low_52w": 100,
        "quarters": list(quarters),
        "years": [year(2025, 80, 45, 9, 900, 90, 500), year(2026, 100, 58, 11, 1100, 110, 600)],
    }


def test_lender_ratios():
    first, latest = compute.compute_lender(bank())["ratios"]
    assert latest["nim"] == pytest.approx(42 / 1000)
    assert latest["roa"] == pytest.approx(11 / 1000)
    assert latest["roe"] == pytest.approx(11 / 100)
    assert latest["equity_to_assets"] == pytest.approx(0.10)
    assert latest["nii_growth"] == pytest.approx(42 / 35 - 1)
    assert latest["loan_growth"] == pytest.approx(0.20)
    assert first["nim"] is None


def test_lender_multiples_use_yahoo_eps_when_quarters_are_missing():
    result = compute.compute_lender(bank())
    assert result["snapshot"]["pe"] == pytest.approx(12.5)
    assert result["snapshot"]["pb"] == pytest.approx(1500 / 110)
    assert any("Yahoo's own EPS" in note for note in result["notes"])


def test_lender_fair_value_averages_pe_and_pb():
    peers = [{"pe": 10, "pb": 1}, {"pe": 20, "pb": 2}, {"pe": 30, "pb": 3}]
    value = compute.compute_lender_valuation(compute.compute_lender(bank()), peers)
    # Median P/E 20 x EPS 12 = 240. Median P/B 2 x book value 11 = 22. Average 131.
    assert value["fair_value_mid"] == pytest.approx(131)
    assert {m["name"]: m["mid"] for m in value["by_method"]} == pytest.approx({"Peer P/E": 240, "Peer P/B": 22})


def test_lender_accounts_must_be_in_rupees():
    with pytest.raises(ValueError):
        compute.compute_lender({**bank(), "currency_label": "USD"})


def test_book_value_uses_the_newest_quarter():
    newer = {"date": date(2026, 9, 30), "value": 200 * CR}
    result = compute.compute_lender({**bank(), "latest_equity": newer})
    assert result["snapshot"]["pb"] == pytest.approx(1500 / 200)
    assert result["book_value_per_share"] == pytest.approx(20)


def test_new_shares_are_pointed_out():
    result = compute.compute_lender({**bank(), "shares": 12.5 * CR})
    assert any("up 25%" in note for note in result["notes"])
