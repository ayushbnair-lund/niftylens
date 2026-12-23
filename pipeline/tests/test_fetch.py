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


def test_years_without_the_parts_are_ignored_when_checking():
    # What GitHub gets for Adani Ports: an old year has a total but no parts.
    filled = fetch.fill_cash_total(balance([None, 30, 9324], [51, 10, None], [21, 20, None]))
    assert filled.loc[TOTAL, "2026"] == 72
    # With no year to check against, the total stays blank.
    unproven = fetch.fill_cash_total(balance([None, None, 9324], [51, 10, None], [21, 20, None]))
    assert pd.isna(unproven.loc[TOTAL, "2026"])
