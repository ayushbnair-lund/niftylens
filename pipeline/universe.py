"""Which companies we cover, their sectors, and who we compare them with.

This is the file to edit if you disagree with a peer group.

- COMPANIES: the companies users can research. That is the Nifty 50 (NSE list,
  December 2026) without its 2 insurers, which need "embedded value" that Yahoo
  doesn't have, and without Jio Financial, whose interest income on Yahoo is
  clearly wrong (Rs 78 crore against revenue of Rs 3,513 crore).
- HDFC Bank is left out too, even as a peer. Yahoo's accounts for it don't match the
  Indian ones: equity is 39% higher for FY2026, probably because Yahoo uses its US
  filings, which value the HDFC Ltd merger differently. Every other company users can
  research matched Screener on equity within 1% on 23 December 2026.
- Banks and NBFCs are marked "lender". They get different ratios: see compute.py.
- PEER_ONLY: companies outside that list, downloaded only so we can compare.

Names and sectors follow NSE's own classification.
"""

# symbol: (name, sector, peers)
_COMPANIES = {
    "ADANIENT": ("Adani Enterprises", "Metals & Mining", "RELIANCE LT GRASIM M&M"),
    "ADANIPORTS": ("Adani Ports and SEZ", "Services", "JSWINFRA GPPL CONCOR"),
    "APOLLOHOSP": ("Apollo Hospitals", "Healthcare", "MAXHEALTH FORTIS NH MEDANTA"),
    "ASIANPAINT": ("Asian Paints", "Consumer Durables", "BERGEPAINT KANSAINER INDIGOPNTS PIDILITIND"),
    "BAJAJ-AUTO": ("Bajaj Auto", "Automobile and Auto Components", "HEROMOTOCO TVSMOTOR EICHERMOT"),
    "BEL": ("Bharat Electronics", "Capital Goods", "HAL BDL MAZDOCK"),
    "BHARTIARTL": ("Bharti Airtel", "Telecommunication", "RELIANCE INDUSTOWER TATACOMM"),
    "BSE": ("BSE", "Financial Services", "MCX CDSL CAMS IEX"),
    "CIPLA": ("Cipla", "Healthcare", "SUNPHARMA DRREDDY LUPIN ZYDUSLIFE"),
    "COALINDIA": ("Coal India", "Oil Gas & Consumable Fuels", "NMDC ONGC OIL NTPC"),
    "DRREDDY": ("Dr. Reddy's Laboratories", "Healthcare", "SUNPHARMA CIPLA LUPIN ZYDUSLIFE AUROPHARMA"),
    "EICHERMOT": ("Eicher Motors", "Automobile and Auto Components", "BAJAJ-AUTO HEROMOTOCO TVSMOTOR"),
    "ETERNAL": ("Eternal (Zomato)", "Consumer Services", "SWIGGY NYKAA JUBLFOOD DMART"),
    "GRASIM": ("Grasim Industries", "Construction Materials", "ULTRACEMCO SHREECEM AMBUJACEM"),
    "HCLTECH": ("HCL Technologies", "Information Technology", "TCS INFY WIPRO TECHM LTM"),
    "HINDALCO": ("Hindalco Industries", "Metals & Mining", "NATIONALUM HINDZINC TATASTEEL JSWSTEEL"),
    "HINDUNILVR": ("Hindustan Unilever", "Fast Moving Consumer Goods", "NESTLEIND BRITANNIA DABUR GODREJCP MARICO"),
    "INDIGO": ("InterGlobe Aviation (IndiGo)", "Services", "GMRAIRPORT IRCTC INDHOTEL"),
    "INFY": ("Infosys", "Information Technology", "TCS HCLTECH WIPRO TECHM LTM"),
    "ITC": ("ITC", "Fast Moving Consumer Goods", "GODFRYPHLP HINDUNILVR BRITANNIA DABUR"),
    "JSWSTEEL": ("JSW Steel", "Metals & Mining", "TATASTEEL JINDALSTEL SAIL"),
    "LT": ("Larsen & Toubro", "Construction", "KEC KPIL BHEL THERMAX"),
    "M&M": ("Mahindra & Mahindra", "Automobile and Auto Components", "MARUTI HYUNDAI TMPV ASHOKLEY ESCORTS"),
    "MARUTI": ("Maruti Suzuki", "Automobile and Auto Components", "HYUNDAI M&M TMPV BAJAJ-AUTO"),
    "MAXHEALTH": ("Max Healthcare", "Healthcare", "APOLLOHOSP FORTIS NH MEDANTA"),
    "NESTLEIND": ("Nestle India", "Fast Moving Consumer Goods", "HINDUNILVR BRITANNIA TATACONSUM DABUR"),
    "NTPC": ("NTPC", "Power", "POWERGRID TATAPOWER ADANIPOWER JSWENERGY"),
    "ONGC": ("Oil & Natural Gas Corporation", "Oil Gas & Consumable Fuels", "OIL GAIL IOC BPCL"),
    "POWERGRID": ("Power Grid Corporation", "Power", "NTPC TATAPOWER ADANIENSOL JSWENERGY"),
    "RELIANCE": ("Reliance Industries", "Oil Gas & Consumable Fuels", "IOC BPCL ONGC BHARTIARTL DMART"),
    "SUNPHARMA": ("Sun Pharmaceutical", "Healthcare", "CIPLA DRREDDY LUPIN ZYDUSLIFE DIVISLAB"),
    "TATACONSUM": ("Tata Consumer Products", "Fast Moving Consumer Goods", "NESTLEIND HINDUNILVR BRITANNIA MARICO DABUR"),
    "TATASTEEL": ("Tata Steel", "Metals & Mining", "JSWSTEEL JINDALSTEL SAIL"),
    "TCS": ("Tata Consultancy Services", "Information Technology", "INFY HCLTECH WIPRO TECHM LTM"),
    "TECHM": ("Tech Mahindra", "Information Technology", "TCS INFY HCLTECH WIPRO LTM"),
    "TITAN": ("Titan Company", "Consumer Durables", "KALYANKJIL PNGJL TRENT DMART"),
    "TMPV": ("Tata Motors Passenger Vehicles", "Automobile and Auto Components", "MARUTI HYUNDAI M&M"),
    "TRENT": ("Trent", "Consumer Services", "DMART VMART VMM TITAN"),
    "ULTRACEMCO": ("UltraTech Cement", "Construction Materials", "SHREECEM AMBUJACEM DALBHARAT JKCEMENT"),
}

# Banks and NBFCs. symbol: (name, sector, peers)
_LENDERS = {
    "AXISBANK": ("Axis Bank", "Financial Services", "ICICIBANK KOTAKBANK FEDERALBNK INDUSINDBK"),
    "BAJAJFINSV": ("Bajaj Finserv", "Financial Services", "BAJFINANCE CHOLAFIN SHRIRAMFIN SUNDARMFIN"),
    "BAJFINANCE": ("Bajaj Finance", "Financial Services", "CHOLAFIN SHRIRAMFIN MUTHOOTFIN SUNDARMFIN"),
    "ICICIBANK": ("ICICI Bank", "Financial Services", "KOTAKBANK AXISBANK FEDERALBNK INDUSINDBK"),
    "KOTAKBANK": ("Kotak Mahindra Bank", "Financial Services", "ICICIBANK AXISBANK FEDERALBNK INDUSINDBK"),
    "SBIN": ("State Bank of India", "Financial Services", "PNB BANKBARODA CANBK UNIONBANK"),
    "SHRIRAMFIN": ("Shriram Finance", "Financial Services", "CHOLAFIN M&MFIN SUNDARMFIN BAJFINANCE"),
}

# Lenders used only as peers. symbol: (name, sector)
_LENDER_PEERS = {
    "BANKBARODA": ("Bank of Baroda", "Financial Services"),
    "CANBK": ("Canara Bank", "Financial Services"),
    "CHOLAFIN": ("Cholamandalam Investment and Finance", "Financial Services"),
    "FEDERALBNK": ("Federal Bank", "Financial Services"),
    "INDUSINDBK": ("IndusInd Bank", "Financial Services"),
    "M&MFIN": ("Mahindra Finance", "Financial Services"),
    "MUTHOOTFIN": ("Muthoot Finance", "Financial Services"),
    "PNB": ("Punjab National Bank", "Financial Services"),
    "SUNDARMFIN": ("Sundaram Finance", "Financial Services"),
    "UNIONBANK": ("Union Bank of India", "Financial Services"),
}

# symbol: (name, sector)
_PEER_ONLY = {
    "ADANIENSOL": ("Adani Energy Solutions", "Power"),
    "ADANIPOWER": ("Adani Power", "Power"),
    "AMBUJACEM": ("Ambuja Cements", "Construction Materials"),
    "ASHOKLEY": ("Ashok Leyland", "Capital Goods"),
    "AUROPHARMA": ("Aurobindo Pharma", "Healthcare"),
    "BDL": ("Bharat Dynamics", "Capital Goods"),
    "BERGEPAINT": ("Berger Paints", "Consumer Durables"),
    "BHEL": ("Bharat Heavy Electricals", "Capital Goods"),
    "BPCL": ("Bharat Petroleum", "Oil Gas & Consumable Fuels"),
    "BRITANNIA": ("Britannia Industries", "Fast Moving Consumer Goods"),
    "CAMS": ("Computer Age Management Services", "Financial Services"),
    "CDSL": ("Central Depository Services", "Financial Services"),
    "CONCOR": ("Container Corporation of India", "Services"),
    "DABUR": ("Dabur India", "Fast Moving Consumer Goods"),
    "DALBHARAT": ("Dalmia Bharat", "Construction Materials"),
    "DIVISLAB": ("Divi's Laboratories", "Healthcare"),
    "DMART": ("Avenue Supermarts (DMart)", "Consumer Services"),
    "ESCORTS": ("Escorts Kubota", "Capital Goods"),
    "FORTIS": ("Fortis Healthcare", "Healthcare"),
    "GAIL": ("GAIL (India)", "Oil Gas & Consumable Fuels"),
    "GMRAIRPORT": ("GMR Airports", "Services"),
    "GODFRYPHLP": ("Godfrey Phillips India", "Fast Moving Consumer Goods"),
    "GODREJCP": ("Godrej Consumer Products", "Fast Moving Consumer Goods"),
    "GPPL": ("Gujarat Pipavav Port", "Services"),
    "HAL": ("Hindustan Aeronautics", "Capital Goods"),
    "HEROMOTOCO": ("Hero MotoCorp", "Automobile and Auto Components"),
    "HINDZINC": ("Hindustan Zinc", "Metals & Mining"),
    "HYUNDAI": ("Hyundai Motor India", "Automobile and Auto Components"),
    "IEX": ("Indian Energy Exchange", "Financial Services"),
    "INDHOTEL": ("Indian Hotels", "Consumer Services"),
    "INDIGOPNTS": ("Indigo Paints", "Consumer Durables"),
    "INDUSTOWER": ("Indus Towers", "Telecommunication"),
    "IOC": ("Indian Oil", "Oil Gas & Consumable Fuels"),
    "IRCTC": ("IRCTC", "Consumer Services"),
    "JINDALSTEL": ("Jindal Steel", "Metals & Mining"),
    "JKCEMENT": ("J.K. Cement", "Construction Materials"),
    "JSWENERGY": ("JSW Energy", "Power"),
    "JSWINFRA": ("JSW Infrastructure", "Services"),
    "JUBLFOOD": ("Jubilant Foodworks", "Consumer Services"),
    "KALYANKJIL": ("Kalyan Jewellers", "Consumer Durables"),
    "KANSAINER": ("Kansai Nerolac Paints", "Consumer Durables"),
    "KEC": ("KEC International", "Construction"),
    "KPIL": ("Kalpataru Projects", "Construction"),
    "LTM": ("LTM (formerly LTIMindtree)", "Information Technology"),
    "LUPIN": ("Lupin", "Healthcare"),
    "MARICO": ("Marico", "Fast Moving Consumer Goods"),
    "MAZDOCK": ("Mazagon Dock Shipbuilders", "Capital Goods"),
    "MCX": ("Multi Commodity Exchange", "Financial Services"),
    "MEDANTA": ("Global Health (Medanta)", "Healthcare"),
    "NATIONALUM": ("National Aluminium", "Metals & Mining"),
    "NH": ("Narayana Hrudayalaya", "Healthcare"),
    "NMDC": ("NMDC", "Metals & Mining"),
    "NYKAA": ("FSN E-Commerce (Nykaa)", "Consumer Services"),
    "OIL": ("Oil India", "Oil Gas & Consumable Fuels"),
    "PIDILITIND": ("Pidilite Industries", "Chemicals"),
    "PNGJL": ("P N Gadgil Jewellers", "Consumer Durables"),
    "SAIL": ("Steel Authority of India", "Metals & Mining"),
    "SHREECEM": ("Shree Cement", "Construction Materials"),
    "SWIGGY": ("Swiggy", "Consumer Services"),
    "TATACOMM": ("Tata Communications", "Telecommunication"),
    "TATAPOWER": ("Tata Power", "Power"),
    "THERMAX": ("Thermax", "Capital Goods"),
    "TVSMOTOR": ("TVS Motor", "Automobile and Auto Components"),
    "VMART": ("V-Mart Retail", "Consumer Services"),
    "VMM": ("Vishal Mega Mart", "Consumer Services"),
    "WIPRO": ("Wipro", "Information Technology"),
    "ZYDUSLIFE": ("Zydus Lifesciences", "Healthcare"),
}

# Companies where a peer-based fair value would be meaningless, and why.
# Their ratios are still calculated and compared.
_NO_VALUATION = {
    "INDIGO": "No fair value: no other listed Indian airline has usable data, "
    "and airports or hotels are not a fair yardstick for an airline.",
    "TMPV": "No fair value: most of the business is Jaguar Land Rover, and no "
    "listed Indian carmaker is a fair yardstick for it.",
    "BAJAJFINSV": "No fair value: it is a holding company for lending and insurance, "
    "and no listed Indian company has the same mix.",
}

# Companies where a DCF would mislead, because of what sits inside their cash flow.
_LENDING_ARM = "No DCF: it owns a lender, so its debt funds loans to customers, not its own business."
_NO_DCF = {
    "BAJAJ-AUTO": _LENDING_ARM,
    "GRASIM": _LENDING_ARM,
    "LT": _LENDING_ARM,
    "M&M": _LENDING_ARM,
    "BSE": "No DCF: its balance sheet includes money it holds for brokers, which distorts its "
    "return on capital.",
    "TMPV": "No DCF: past years include the commercial vehicle business it split from.",
}

_WITH_INSURER = (
    "Group accounts include an insurance business, so net interest margin and ROA look "
    "lower than the bank reports for itself."
)

# Things a reader should know before trusting the numbers.
_CAUTIONS = {
    "BAJAJ-AUTO": "Owns a lending business, so debt looks high and cash flow looks low.",
    "GRASIM": "Owns Aditya Birla Capital (a lender) and UltraTech, so debt and EV/EBITDA are distorted.",
    "LT": "Owns L&T Finance (a lender), so debt looks high.",
    "M&M": "Owns Mahindra Finance (a lender), so debt looks high and cash flow looks low.",
    "ADANIENT": "A mix of unrelated businesses. No peer is a close match.",
    "RELIANCE": "Oil, telecom and retail in one company, so its peers have very different multiples.",
    "TMPV": "Split from the commercial vehicle business in October 2025, so past years are not "
    "comparable, and the 40% one-day price drop on 14 October 2025 is the split, not a crash.",
    "ICICIBANK": _WITH_INSURER,
    "KOTAKBANK": _WITH_INSURER,
    "SBIN": _WITH_INSURER,
    "BAJAJFINSV": "A holding company: its lending figures are mostly those of Bajaj Finance, and it "
    "also owns insurers.",
}


def _ns(symbol):
    """Yahoo adds .NS to NSE symbols: TITAN -> TITAN.NS."""
    return f"{symbol}.NS"


COMPANIES = {
    _ns(symbol): {
        "name": name,
        "sector": sector,
        "kind": "lender" if symbol in _LENDERS else "company",
        "peers": [_ns(peer) for peer in peers.split()],
        "no_valuation": _NO_VALUATION.get(symbol),
        "no_dcf": _NO_DCF.get(symbol),
        "caution": _CAUTIONS.get(symbol),
    }
    for symbol, (name, sector, peers) in {**_COMPANIES, **_LENDERS}.items()
}

PEER_ONLY = {
    _ns(symbol): {
        "name": name,
        "sector": sector,
        "kind": "lender" if symbol in _LENDER_PEERS else "company",
    }
    for symbol, (name, sector) in {**_PEER_ONLY, **_LENDER_PEERS}.items()
}

LENDERS = {t for t, info in {**COMPANIES, **PEER_ONLY}.items() if info["kind"] == "lender"}

ALL_TICKERS = [*COMPANIES, *PEER_ONLY]
