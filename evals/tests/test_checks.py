"""Checks that the scoring itself is right. A broken marker is worse than none."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import run_evals as e


def test_directions_catches_wrong_words():
    assert e.check_directions("Total equity rose to ₹6,971 crore from ₹9,368 crore.")
    assert e.check_directions("Margin fell from 10.1% to 12.8%.")
    assert e.check_directions("EBITDA margin: 20.9% (down from 18.8%)")
    assert e.check_directions("Profit grew from ₹7,258 crore in FY2025 to -₹2,392 crore.")


def test_directions_accepts_right_words():
    assert not e.check_directions("Equity fell to ₹6,971 crore from ₹9,368 crore.")
    assert not e.check_directions("Margin fell from 12.8% in FY2023 to 10.1% in FY2026.")
    assert not e.check_directions("Net income: -₹2,392 crore in FY2026, down from ₹7,258 crore in FY2025.")
    assert not e.check_directions("Revenue rose 5.1% from ₹80,803 crore to ₹84,962 crore")
    assert not e.check_directions("EBITDA fell as revenue increased from 10 to 20")


def test_directions_does_not_read_a_year_as_a_figure():
    assert not e.check_directions("Revenue: ₹27,610 crore for FY2026, up from ₹23,769 crore")
    assert not e.check_directions("ROE: 23.0% for FY2026, down from 25.2% for FY2025")
    assert e.check_directions("ROE: 25.2% in FY2026, down from 23.0% in FY2025")


def test_directions_understands_ratios_written_with_a_colon():
    assert not e.check_directions("Net debt to equity: 0.35:1 (down from 0.6:1)")
    assert e.check_directions("Net debt to equity: 0.35:1 (up from 0.6:1)")
    assert not e.check_directions("Net debt to equity: 0.35:1 (improved from 0.6:1)")
    assert e.check_directions("Margin improved from 12.8% to 10.1%.")


def test_invented_numbers():
    assert "45.2" in e.check_numbers("Growth averaged 45.2%.", '"44.9%"')
    assert not e.check_numbers("Revenue ₹87,584 crore, over 3 years.", '"₹87,584 crore"')


def test_right_answer():
    assert not e.check_right_answer("P/E of 60.2x against 58.7x", [60.2, 58.7])
    assert not e.check_right_answer("A loss of ₹2,392 crore", [-2392])
    assert e.check_right_answer("P/E of 60.2x", [60.2, 58.7])
    assert not e.check_right_answer("Cipla leads", ["Cipla"])


def test_causes():
    assert e.check_causes("## Analysis\nMargins fell because of competition.")
    assert not e.check_causes("Possible reasons, not verified by this data: competition, fuel.")
    assert not e.check_causes("## Risks\nDebt.\n## What would change the view\n- Easing competition")


def test_causes_allows_plain_statements():
    assert not e.check_causes("NiftyLens does not track management personnel.")
    assert e.check_causes("A P/E of 7.1x reflects low investor confidence.")


def test_rounding():
    assert e.rounded("roe", 0.3713) == 37.1
    assert e.rounded("high_52w", 491.25) == 491.3
    assert e.rounded("revenue_cr", 87583.6) == 87584
    assert e.rounded("debt_to_equity", 1.951) == 1.95


def test_small_numbers_are_fine_as_counts_but_not_as_figures():
    assert e.check_numbers("Over 4 years, for 2 reasons", "") == ""
    assert "4" in e.check_numbers("Margins rose 4%", "")
    assert "7" in e.check_numbers("About ₹7 a share", "")


def test_directions_catches_a_comparison_with_another_measure():
    assert e.check_directions("ROE was 16.4%, up from the prior year's ROCE of 17.0%.")
    assert not e.check_directions("ROE was 18.2%, up from the prior year's 16.4%.")


def test_format_needs_each_heading_on_its_own_line():
    good = "\n".join(f"## {h}\ntext" for h in e.HEADINGS) + "\n(Source: Yahoo Finance via yfinance, as of 2026-12-22)"
    assert e.check_format(good) == ""
    assert e.check_format("No advice. " + good) == "no Summary section"


def test_a_source_can_have_brackets_of_its_own():
    note = "\n".join(f"## {h}\ntext" for h in e.HEADINGS)
    infosys = "(Source: Yahoo Finance via yfinance (converted from US dollars), as of 2026-12-23)"
    assert e.check_format(f"{note}\n{infosys}") == ""
    assert e.check_format(f"{note}\n(Source: Yahoo Finance (converted from US dollars))") == "no source"


def test_causes_allows_competitors_as_a_word_for_peers():
    assert not e.check_causes("Its P/E is above the median, so it is expensive compared to competitors.")
    assert e.check_causes("Margins fell because competitors cut prices.")


def test_causes_are_fine_with_a_company_document_behind_them():
    cited = "Management said raw material costs fell (Source: Earnings call, November 2026, page 5)."
    assert e.check_causes(cited) == ""
    assert e.check_causes("Margins rose because raw material costs fell.") != ""


def test_cited_pages_must_come_from_the_search():
    known = "Source: Earnings call, November 2026, page 5"
    assert e.check_documents("(Source: Earnings call, November 2026, page 5)", known) == ""
    assert "page 51" in e.check_documents("(Source: Earnings call, November 2026, page 51)", known)


def test_right_answers_in_words():
    assert e.in_words("ratios.roe.2026", 37.1) == "ROE FY2026: 37.1%"
    assert e.in_words("financials.fcf_cr.2025", 87584.0) == "Free cash flow FY2025: ₹87,584 crore"
    assert e.in_words("peer_median.pe", 58.7) == "Peer median P/E: 58.7x"
    assert e.in_words("snapshots.price", 4803.5) == "Price: ₹4,803.5"
    assert e.in_words("financials.total_debt_cr.2025", 213642.0) == "Total debt FY2025: ₹2,13,642 crore"
