"""Checks for the text handling in documents.py. Nothing here touches the internet."""

from datetime import date

import pytest

import documents as d

PAGE = """
<h3>Annual reports</h3><ul>
<li><a href="https://x.test/ar25.pdf" class="a">Annual Report 2025</a></li>
<li><a href="https://x.test/ar26.pdf?a=1&amp;b=2" class="a">Annual Report 2026</a></li></ul>
<h3>Concalls</h3><ul>
<li class="flex"><div class="nowrap">Aug 2026</div><a href="https://x.test/aug.pdf" title="Raw Transcript">T</a></li>
<li class="flex"><div class="nowrap">Nov 2026</div><a href="https://x.test/nov.pdf" title="Raw Transcript">T</a></li>
<li class="flex"><div class="nowrap">May 2026</div><a href="https://x.test/ppt.pdf" title="PPT">P</a></li></ul>
"""


def test_find_links():
    links = d.find_links(PAGE)
    assert [link["title"] for link in links] == [
        "Earnings call, November 2026", "Earnings call, August 2026", "Annual report FY2026"]
    assert links[2]["url"].endswith("a=1&b=2")
    assert links[0]["doc_date"] == date(2026, 11, 1)


def test_repeated_headers_are_dropped():
    pages = [f"Titan Company\nPage {n} of 6\nwords {n} here" for n in range(6)]
    assert d.tidy_pages(pages)[2] == "words 2 here"


def test_tables_are_not_prose():
    assert d.is_prose("We expect margins to improve. " * 20)
    assert not d.is_prose("Revenue 1234 5678 " * 40)


def test_annual_report_stops_at_the_auditors_report():
    pages = ["Contents: Independent Auditor's Report 267"] + ["story"] * 5 + ["INDEPENDENT AUDITOR’S REPORT"] + ["x"] * 3
    assert len(d.before_the_accounts(pages)) == 6


def test_pieces_remember_who_is_speaking():
    talk = "Ashok Sonthalia: " + "\n".join(["We saw strong demand this quarter in every region."] * 60)
    pieces = d.cut_into_pieces([talk], is_call=True)
    assert len(pieces) > 1
    assert pieces[1]["text"].startswith("[Ashok Sonthalia continues]")
    assert all(piece["page"] == 1 for piece in pieces)


def test_viewer_links_lead_to_the_pdf():
    assert d.pdf_address("https://x.test/pdf-viewer?pdf=%2Fcalls%2Fq2.pdf") == "https://x.test/calls/q2.pdf"
    assert d.pdf_address("https://x.test/a.pdf?x=1&amp;y=2") == "https://x.test/a.pdf?x=1&y=2"


def test_only_web_addresses_are_opened():
    for link in ("file:///etc/hosts", "javascript:alert(1)", "http://x.test/a.pdf"):
        with pytest.raises(ValueError):
            d.download(link)
