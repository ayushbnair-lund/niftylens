"""Which companies we cover, their sectors, and who we compare them with.

This is the file to edit if you disagree with a peer group, a name or a company's type.

Everything on NSE's own list (lists/ind_nifty500list.csv, downloaded on 22 December 2026) is
looked at. The list's name and length are for us only: the website never mentions them. To
update it, download the file again from
https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv

- Tier 1: the companies typed out below, with hand-picked peers. Their earnings calls and
  annual reports are searchable too.
- Tier 2: everything else on the list. Its peers are picked by a rule: the same industry, and
  0.3 to 3 times its size (see peers.py). Accounts, ratios and valuation, but no documents.
- PEER_ONLY: a few companies that aren't on the list, downloaded only to compare with.

Being here doesn't mean a company appears on the site. The quality gate (quality.py) hides
the ones whose data is missing or makes no sense, and saves the reason.

Names and sectors follow NSE's own classification.
"""

import csv
import re
from pathlib import Path

LIST = Path(__file__).parent / "lists" / "ind_nifty500list.csv"

# --- What kind of company it is -------------------------------------------------
# Banks, NBFCs (lenders that can't take ordinary deposits) and insurers each get their own
# ratios: see compute.py. Every financial company must be in one of these four groups. A new
# one on NSE's list that isn't stays hidden until someone puts it in the right group.

BANKS = set(
    "AUBANK AXISBANK BANDHANBNK BANKBARODA BANKINDIA CANBK CENTRALBK CUB FEDERALBNK HDFCBANK "
    "ICICIBANK IDBI IDFCFIRSTB INDIANB INDUSINDBK IOB J&KBANK KARURVYSYA KOTAKBANK MAHABANK "
    "PNB RBLBANK SBIN UCOBANK UNIONBANK YESBANK".split()
)
NBFCS = set(
    "AADHARHFC AAVAS ABCAPITAL APTUS BAJAJFINSV BAJAJHFL BAJFINANCE CANFINHOME CGCL CHOLAFIN "
    "CHOLAHLDNG CREDITACC FIVESTAR HDBFS HOMEFIRST HUDCO IFCI IIFL IREDA IRFC JIOFIN LICHSGFIN "
    "LTF M&MFIN MANAPPURAM MUTHOOTFIN PFC PIRAMALFIN PNBHOUSING POONAWALLA RECLTD SAMMAANCAP "
    "SBICARD SHRIRAMFIN SUNDARMFIN TATACAP".split()
)
LIFE_INSURERS = set("CANHLIFE HDFCLIFE ICICILIFE LICI MFSL SBILIFE".split())
INSURERS = LIFE_INSURERS | set("GICRE ICICIGI NIACL STARHEALTH".split())
# Exchanges, brokers, fund managers and payment firms earn fees, so ordinary ratios suit them.
FEE_EARNERS = set(
    "360ONE ABSLAMC AIIL ANANDRATHI ANGELONE BAJAJHLDNG BSE CAMS CDSL CHOICEIN CRISIL GROWW "
    "HDFCAMC ICICIAMC IEX JMFINANCIL KFINTECH MCX MOTILALOFS NAM-INDIA NUVAMA PAYTM PINELABS "
    "POLICYBZR TATAINVEST UTIAMC".split()
)

# --- Tier 1 -----------------------------------------------------------------------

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
    # Banks and NBFCs
    "AXISBANK": ("Axis Bank", "Financial Services", "ICICIBANK KOTAKBANK FEDERALBNK INDUSINDBK"),
    "BAJAJFINSV": ("Bajaj Finserv", "Financial Services", "BAJFINANCE CHOLAFIN SHRIRAMFIN SUNDARMFIN"),
    "BAJFINANCE": ("Bajaj Finance", "Financial Services", "CHOLAFIN SHRIRAMFIN MUTHOOTFIN SUNDARMFIN"),
    "ICICIBANK": ("ICICI Bank", "Financial Services", "KOTAKBANK AXISBANK FEDERALBNK INDUSINDBK"),
    "KOTAKBANK": ("Kotak Mahindra Bank", "Financial Services", "ICICIBANK AXISBANK FEDERALBNK INDUSINDBK"),
    "SBIN": ("State Bank of India", "Financial Services", "PNB BANKBARODA CANBK UNIONBANK"),
    "SHRIRAMFIN": ("Shriram Finance", "Financial Services", "CHOLAFIN M&MFIN SUNDARMFIN BAJFINANCE"),
}

# --- Tier 2: names ------------------------------------------------------------------
# NSE's list has registered names. These are the ones people know. The rest are used as they are,
# without "Ltd.".

_NAMES = {
    "ACUTAAS": "Acutaas Chemicals",
    "ADANIENSOL": "Adani Energy Solutions",
    "ADANIPOWER": "Adani Power",
    "AFFLE": "Affle",
    "AMBUJACEM": "Ambuja Cements",
    "APOLLOTYRE": "Apollo Tyres",
    "ASHOKLEY": "Ashok Leyland",
    "ASTERDM": "Aster DM Healthcare",
    "AUROPHARMA": "Aurobindo Pharma",
    "BANKBARODA": "Bank of Baroda",
    "BDL": "Bharat Dynamics",
    "BERGEPAINT": "Berger Paints",
    "BHEL": "Bharat Heavy Electricals",
    "BIRET": "Brookfield India REIT",
    "BPCL": "Bharat Petroleum",
    "BRITANNIA": "Britannia Industries",
    "CAMS": "Computer Age Management Services",
    "CANBK": "Canara Bank",
    "CCL": "CCL Products",
    "CDSL": "Central Depository Services",
    "CEATLTD": "CEAT",
    "CHOLAFIN": "Cholamandalam Investment and Finance",
    "CMPDI": "CMPDI (Central Mine Planning)",
    "CONCOR": "Container Corporation of India",
    "CPPLUS": "Aditya Infotech (CP Plus)",
    "CROMPTON": "Crompton Greaves Consumer",
    "DABUR": "Dabur India",
    "DALBHARAT": "Dalmia Bharat",
    "DEEPAKFERT": "Deepak Fertilisers",
    "DIVISLAB": "Divi's Laboratories",
    "DMART": "Avenue Supermarts (DMart)",
    "ECLERX": "eClerx Services",
    "EIDPARRY": "EID Parry",
    "EIHOTEL": "EIH (Oberoi Hotels)",
    "ELECON": "Elecon Engineering",
    "EMBASSY": "Embassy Office Parks REIT",
    "ENRIN": "Siemens Energy India",
    "ESCORTS": "Escorts Kubota",
    "FACT": "FACT (Fertilisers and Chemicals Travancore)",
    "FEDERALBNK": "Federal Bank",
    "FIRSTCRY": "FirstCry (Brainbees Solutions)",
    "FORTIS": "Fortis Healthcare",
    "GAIL": "GAIL (India)",
    "GESHIP": "Great Eastern Shipping",
    "GICRE": "GIC Re (General Insurance Corporation of India)",
    "GLAXO": "GlaxoSmithKline Pharmaceuticals",
    "GMRAIRPORT": "GMR Airports",
    "GODFRYPHLP": "Godfrey Phillips India",
    "GODREJCP": "Godrej Consumer Products",
    "GROWW": "Groww (Billionbrains Garage Ventures)",
    "GRSE": "Garden Reach Shipbuilders",
    "GVT&D": "GE Vernova T&D",
    "HAL": "Hindustan Aeronautics",
    "HEROMOTOCO": "Hero MotoCorp",
    "HINDZINC": "Hindustan Zinc",
    "HONASA": "Mamaearth (Honasa Consumer)",
    "HUDCO": "HUDCO (Housing & Urban Development Corporation)",
    "HYUNDAI": "Hyundai Motor India",
    "ICICIAMC": "ICICI Prudential Asset Management",
    "IEX": "Indian Energy Exchange",
    "IGIL": "International Gemological Institute",
    "IKS": "IKS Health (Inventurus Knowledge Solutions)",
    "INDHOTEL": "Indian Hotels",
    "INDIAMART": "IndiaMART",
    "INDUSINDBK": "IndusInd Bank",
    "INDUSTOWER": "Indus Towers",
    "IOC": "Indian Oil",
    "IRCTC": "IRCTC",
    "IREDA": "IREDA (Indian Renewable Energy Development Agency)",
    "IRFC": "IRFC (Indian Railway Finance Corporation)",
    "J&KBANK": "Jammu & Kashmir Bank",
    "JINDALSTEL": "Jindal Steel",
    "JKCEMENT": "J.K. Cement",
    "JSWENERGY": "JSW Energy",
    "JSWINFRA": "JSW Infrastructure",
    "JUBLFOOD": "Jubilant Foodworks",
    "KALYANKJIL": "Kalyan Jewellers",
    "KEC": "KEC International",
    "KFINTECH": "KFin Technologies",
    "KIMS": "KIMS Hospitals (Krishna Institute of Medical Sciences)",
    "KIRLOSENG": "Kirloskar Oil Engines",
    "KPIL": "Kalpataru Projects",
    "KPRMILL": "KPR Mill",
    "LALPATHLAB": "Dr Lal PathLabs",
    "LICI": "LIC (Life Insurance Corporation of India)",
    "LODHA": "Lodha Developers",
    "LTM": "LTM (formerly LTIMindtree)",
    "LUPIN": "Lupin",
    "M&MFIN": "Mahindra Finance",
    "MANKIND": "Mankind Pharma",
    "MARICO": "Marico",
    "MAZDOCK": "Mazagon Dock Shipbuilders",
    "MCX": "Multi Commodity Exchange",
    "MEDANTA": "Global Health (Medanta)",
    "MPHASIS": "Mphasis",
    "MRPL": "MRPL (Mangalore Refinery & Petrochemicals)",
    "MUTHOOTFIN": "Muthoot Finance",
    "NATIONALUM": "National Aluminium",
    "NAUKRI": "Info Edge (Naukri)",
    "NH": "Narayana Hrudayalaya",
    "NIACL": "New India Assurance",
    "NMDC": "NMDC",
    "NSLNISP": "NMDC Steel",
    "NYKAA": "FSN E-Commerce (Nykaa)",
    "OFSS": "Oracle Financial Services Software",
    "OIL": "Oil India",
    "PAYTM": "Paytm (One 97 Communications)",
    "PFC": "Power Finance Corporation",
    "PIDILITIND": "Pidilite Industries",
    "PNB": "Punjab National Bank",
    "POLICYBZR": "PB Fintech (Policybazaar)",
    "PWL": "PhysicsWallah",
    "RAILTEL": "RailTel Corporation of India",
    "RAINBOW": "Rainbow Children's Medicare",
    "RAMCOCEM": "Ramco Cements",
    "RECLTD": "REC (Rural Electrification Corporation)",
    "RHIM": "RHI Magnesita India",
    "RRKABEL": "RR Kabel",
    "RVNL": "Rail Vikas Nigam",
    "SAIL": "Steel Authority of India",
    "SHREECEM": "Shree Cement",
    "SIGNATURE": "Signature Global",
    "SONACOMS": "Sona BLW Precision Forgings",
    "STARHEALTH": "Star Health Insurance",
    "SUNDARMFIN": "Sundaram Finance",
    "SWIGGY": "Swiggy",
    "TARIL": "Transformers and Rectifiers",
    "TATACOMM": "Tata Communications",
    "TATAPOWER": "Tata Power",
    "TECHNOE": "Techno Electric & Engineering",
    "THERMAX": "Thermax",
    "TMCV": "Tata Motors Commercial Vehicles",
    "TVSMOTOR": "TVS Motor",
    "UNIONBANK": "Union Bank of India",
    "VMM": "Vishal Mega Mart",
    "VOGL": "Vedanta Oil and Gas",
    "WIPRO": "Wipro",
    "ZENSARTECH": "Zensar Technologies",
    "ZFCVINDIA": "ZF Commercial Vehicle Control Systems",
    "ZYDUSLIFE": "Zydus Lifesciences",
}

# Not on the list, used only as peers. symbol: (name, sector)
_PEER_ONLY = {
    "GPPL": ("Gujarat Pipavav Port", "Services"),
    "INDIGOPNTS": ("Indigo Paints", "Consumer Durables"),
    "KANSAINER": ("Kansai Nerolac Paints", "Consumer Durables"),
    "PNGJL": ("P N Gadgil Jewellers", "Consumer Durables"),
    "VMART": ("V-Mart Retail", "Consumer Services"),
}

# --- Hand-written warnings and exceptions --------------------------------------------

# Never shown, whatever the data says, and why. The gate saves this as the reason.
_TRUST = "A property trust (REIT). It is valued on the rent it pays out, which Yahoo doesn't have."
EXCLUDED = {
    "HDFCBANK": "Yahoo's accounts don't match the Indian ones: equity was 39% higher for FY2026, "
    "probably because Yahoo uses its US filings, which value the HDFC Ltd merger differently.",
    "BAGMANE": _TRUST,
    "BIRET": _TRUST,
    "EMBASSY": _TRUST,
}

# Companies where a peer-based fair value would be meaningless, and why.
# Their ratios are still calculated and compared.
_HOLDING = "No fair value: it mostly holds shares in other companies, so its own profit says little about its worth."
_NO_VALUATION = {
    "INDIGO": "No fair value: no other listed Indian airline has usable data, "
    "and airports or hotels are not a fair yardstick for an airline.",
    "TMPV": "No fair value: most of the business is Jaguar Land Rover, and no "
    "listed Indian carmaker is a fair yardstick for it.",
    "BAJAJFINSV": "No fair value: it is a holding company for lending and insurance, "
    "and no listed Indian company has the same mix.",
    "ABCAPITAL": "No fair value: it mixes lending, insurance and fund management, "
    "and no listed Indian company has the same mix.",
    "AIIL": _HOLDING,
    "BAJAJHLDNG": _HOLDING,
    "CHOLAHLDNG": _HOLDING,
    "GODREJIND": _HOLDING,
    "TATAINVEST": _HOLDING,
}

# Companies where a DCF would mislead, because of what sits inside their cash flow.
_LENDING_ARM = "No DCF: it owns a lender, so its debt funds loans to customers, not its own business."
_CLIENT_MONEY = "No DCF: its balance sheet includes money it holds for customers, which distorts its return on capital."
_NO_DCF = {
    "BAJAJ-AUTO": _LENDING_ARM,
    "GRASIM": _LENDING_ARM,
    "LT": _LENDING_ARM,
    "M&M": _LENDING_ARM,
    "ASHOKLEY": _LENDING_ARM,
    "GODREJIND": _LENDING_ARM,
    "TVSMOTOR": _LENDING_ARM,
    "BSE": "No DCF: its balance sheet includes money it holds for brokers, which distorts its "
    "return on capital.",
    "TMPV": "No DCF: past years include the commercial vehicle business it split from.",
    **dict.fromkeys(
        "360ONE ANGELONE CHOICEIN GROWW IEX JMFINANCIL MCX MOTILALOFS NUVAMA PAYTM PINELABS".split(),
        _CLIENT_MONEY,
    ),
    **dict.fromkeys(["AIIL", "BAJAJHLDNG", "TATAINVEST"], "No DCF: it mostly holds shares in other companies."),
}

_WITH_INSURER = (
    "Group accounts include an insurance business, so net interest margin and ROA look "
    "lower than the bank reports for itself."
)
_LIFE = (
    "Life insurers are usually judged on embedded value, which Yahoo doesn't have. P/E and P/B say "
    "less about them, so treat the fair value as rough."
)

# Things a reader should know before trusting the numbers.
# Yahoo counts the excise duty a company collects for the government as revenue, and doesn't
# say how much it was. These were 8% to 250% above Screener's sales for FY2026.
_EXCISE = (
    "Revenue here includes the excise duty it collects for the government, so its margins look lower "
    "than the ones the company reports."
)
_PAYS_EXCISE = {
    "ABDL", "RADICO", "UBL", "UNITDSPR",  # alcohol
    "GODFRYPHLP", "ITC",  # cigarettes
    "BPCL", "CHENNPETRO", "HINDPETRO", "IOC", "MRPL",  # fuel
}

_CAUTIONS = {
    "BAJAJ-AUTO": "Owns a lending business, so debt looks high and cash flow looks low.",
    "GRASIM": "Owns Aditya Birla Capital (a lender) and UltraTech, so debt and EV/EBITDA are distorted.",
    "LT": "Owns L&T Finance (a lender), so debt looks high.",
    "M&M": "Owns Mahindra Finance (a lender), so debt looks high and cash flow looks low.",
    "ASHOKLEY": "Owns Hinduja Leyland Finance (a lender), so debt looks high and cash flow looks low.",
    "GODREJIND": "Owns Godrej Capital (a lender) and Godrej Properties, so debt looks high.",
    "TVSMOTOR": "Owns TVS Credit (a lender), so debt looks high and cash flow looks low.",
    "ADANIENT": "A mix of unrelated businesses. No peer is a close match.",
    "RELIANCE": "Oil, telecom and retail in one company, so its peers have very different multiples.",
    "TMPV": "Split from the commercial vehicle business in October 2025, so past years are not "
    "comparable, and the 40% one-day price drop on 14 October 2025 is the split, not a crash.",
    "ICICIBANK": _WITH_INSURER,
    "KOTAKBANK": _WITH_INSURER,
    "SBIN": _WITH_INSURER,
    "BAJAJFINSV": "A holding company: its lending figures are mostly those of Bajaj Finance, and it "
    "also owns insurers.",
    "ABCAPITAL": "Group accounts mix lending, insurance and fund management.",
    "CHOLAHLDNG": "A holding company: its figures are mostly those of Cholamandalam Investment and Finance.",
    **dict.fromkeys(LIFE_INSURERS, _LIFE),
    **dict.fromkeys(_PAYS_EXCISE, _EXCISE),
}


# --- Putting it together ---------------------------------------------------------------


def _ns(symbol):
    """Yahoo adds .NS to NSE symbols: TITAN -> TITAN.NS."""
    return f"{symbol}.NS"


def kind_of(symbol):
    """Which set of ratios a company gets."""
    for kind, members in (("bank", BANKS), ("nbfc", NBFCS), ("insurer", INSURERS)):
        if symbol in members:
            return kind
    return "company"


def line_of_business(symbol, industry):
    """Yahoo's industry, used to find peers. Yahoo files a health insurer under life insurance
    and puts one general insurer in a group of its own, so those are grouped here."""
    if symbol in INSURERS:
        return "Life insurance" if symbol in LIFE_INSURERS else "General insurance"
    return industry


def tidy(name):
    """"Dixon Technologies (India) Ltd." becomes "Dixon Technologies"."""
    name = re.sub(r"\s*\((India|I)\)", "", name)
    name = re.sub(r",? (Ltd|Limited)\.?$", "", name, flags=re.I)
    return re.sub(r"(Insurance|Asset Management) Company$", r"\1", name).strip()


def _entry(symbol, name, sector, tier, peers=()):
    return {
        "name": name,
        "sector": sector,
        "tier": tier,
        "kind": kind_of(symbol),
        "peers": [_ns(peer) for peer in peers],  # empty in tier 2: peers.py fills them in
        "no_valuation": _NO_VALUATION.get(symbol),
        "no_dcf": _NO_DCF.get(symbol),
        "caution": _CAUTIONS.get(symbol),
    }


def read_list():
    """NSE's file: symbol, name and sector of every company on it."""
    with open(LIST, encoding="utf-8") as file:
        return [(row["Symbol"], row["Company Name"], row["Industry"]) for row in csv.DictReader(file)]


COMPANIES = {
    _ns(symbol): _entry(symbol, name, sector, 1, peers.split())
    for symbol, (name, sector, peers) in _COMPANIES.items()
}
TIER_2 = {
    _ns(symbol): _entry(symbol, _NAMES.get(symbol) or tidy(name), sector, 2)
    for symbol, name, sector in read_list()
    if symbol not in _COMPANIES
}
PEER_ONLY = {_ns(symbol): _entry(symbol, name, sector, None) for symbol, (name, sector) in _PEER_ONLY.items()}

UNIVERSE = {**COMPANIES, **TIER_2, **PEER_ONLY}

# Financial companies nobody has put in a group yet. The gate hides them.
UNSORTED = {
    _ns(symbol)
    for symbol, _, sector in read_list()
    if sector == "Financial Services" and symbol not in BANKS | NBFCS | INSURERS | FEE_EARNERS
}
