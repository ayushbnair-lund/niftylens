"""Checks for peers.py: who counts as a peer of whom."""

from peers import choose_peers


def firm(cap, industry="Cables", sector="Capital Goods", kind="company"):
    return {"kind": kind, "industry": industry, "sector": sector, "market_cap_cr": cap}


FIRMS = {
    "OWN": firm(1000),
    "TWIN": firm(1100),
    "SMALL": firm(300),  # exactly 0.3 times
    "BIG": firm(3000),  # exactly 3 times
    "TINY": firm(299),
    "GIANT": firm(3001),
    "BANK": firm(1000, kind="bank"),
    "PUMPS": firm(900, industry="Pumps"),
}


def test_same_industry_and_similar_size_closest_first():
    assert choose_peers("OWN", FIRMS) == (["TWIN", "BIG", "SMALL"], True)


def test_too_few_in_the_industry_fills_up_from_the_sector():
    firms = {t: f for t, f in FIRMS.items() if t not in ("SMALL", "BIG")}
    assert choose_peers("OWN", firms) == (["TWIN", "PUMPS"], False)


def test_at_most_eight():
    crowd = {"OWN": firm(1000), **{f"P{n}": firm(1000 + n) for n in range(1, 20)}}
    peers, close = choose_peers("OWN", crowd)
    assert peers == [f"P{n}" for n in range(1, 9)] and close


def test_no_industry_never_matches_another_blank_one():
    firms = {"OWN": firm(1000, industry=None, sector="A"), "X": firm(1000, industry=None, sector="B")}
    assert choose_peers("OWN", firms) == ([], False)
