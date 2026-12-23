"""Finds companies to compare with, for the ones without a hand-made peer group.

A good peer does the same business and is of a similar size. "The same business" means the
same industry in Yahoo's list. "A similar size" means a market value between 0.3 and 3 times
the company's own.

Like compute.py, everything here is pure: numbers in, numbers out.
"""

from math import log

SMALLEST, LARGEST = 0.3, 3  # times the company's own market value
MOST = 8  # the closest in size are kept
ENOUGH = 3  # fewer than this can't show what is normal


def similar(ticker, firms, field):
    """Others of the same kind with the same field (industry or sector) and a similar size,
    closest in size first."""
    own = firms[ticker]
    found = [
        (abs(log(firm["market_cap_cr"] / own["market_cap_cr"])), other)
        for other, firm in firms.items()
        if other != ticker
        and firm["kind"] == own["kind"]
        and firm[field]
        and firm[field] == own[field]
        and SMALLEST <= firm["market_cap_cr"] / own["market_cap_cr"] <= LARGEST
    ]
    return [other for _, other in sorted(found)][:MOST]


def choose_peers(ticker, firms):
    """Returns (peers, close). close is False if there were too few in the same industry, so
    the rest came from the wider sector. Those are fine to look at side by side, but too
    different to value a company with.

    firms: ticker -> {"kind", "industry", "sector", "market_cap_cr"}
    """
    peers = similar(ticker, firms, "industry")
    if len(peers) >= ENOUGH:
        return peers, True
    wider = [other for other in similar(ticker, firms, "sector") if other not in peers]
    return (peers + wider)[:MOST], False
