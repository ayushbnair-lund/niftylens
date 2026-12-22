"""Which companies we cover.

Will hold the ticker list (Nifty 50 without banks, NBFCs and insurers, about 35
companies), each company's sector, and its hand-made group of 3 to 5 peers.
Tickers use the .NS suffix, e.g. TITAN.NS.
"""

# ticker -> name, sector, industry and peer group. Empty until the next step.
COMPANIES: dict[str, dict] = {}
