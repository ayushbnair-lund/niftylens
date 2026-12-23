"""Checks for filling gaps in Yahoo's data."""

import pandas as pd

import fetch

TOTAL = "Cash Cash Equivalents And Short Term Investments"


def balance(totals, cash, investments):
    rows = {TOTAL: totals, "Cash And Cash Equivalents": cash, "Other Short Term Investments": investments}
    return pd.DataFrame(rows, index=["2026", "2025", "2024"], dtype=float).T


def test_blank_cash_total_is_filled_when_other_years_add_up():
    filled = fetch.fill_cash_total(balance([None, 30, 40], [51, 10, 15], [21, 20, 25]))
    assert filled.loc[TOTAL, "2026"] == 72


def test_blank_cash_total_stays_blank_when_other_years_do_not_add_up():
    filled = fetch.fill_cash_total(balance([None, 30, 40], [51, 10, 15], [21, 90, 25]))
    assert pd.isna(filled.loc[TOTAL, "2026"])


def test_blank_cash_total_stays_blank_when_a_part_is_missing():
    filled = fetch.fill_cash_total(balance([None, 30, 40], [51, 10, 15], [None, 20, 25]))
    assert pd.isna(filled.loc[TOTAL, "2026"])
