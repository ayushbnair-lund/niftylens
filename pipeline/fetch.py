"""Step 1 of the pipeline: download raw data from Yahoo Finance (yfinance).

This file only downloads and picks out the lines we need. It does no maths.
If a company's data is incomplete it is dropped, and the reason is recorded.
"""

import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pandas as pd
import yfinance as yf

from universe import UNIVERSE

# yfinance prints its own errors. We collect and report failures ourselves.
logging.getLogger("yfinance").setLevel(logging.CRITICAL)

MIN_YEARS = 3  # a company needs at least this many complete years
ATTEMPTS = 3  # tries per company before giving up
# Yahoo slows down or blocks anyone who asks too fast, so companies go in batches.
BATCH = 40  # companies per batch
WORKERS = 5  # companies downloaded at the same time within a batch
BATCH_PAUSE = 8  # seconds between batches
RETRY_PAUSE = 30  # seconds to wait before going back to the failures
PRICE_DAYS = 750  # a little over 2 years: the DCF's beta needs 105 weeks

# Our name for each number -> (which statement, Yahoo's name for it).
# If there are two Yahoo names, the second is used when the first is missing.
YEARLY_LINES = {
    "revenue": ("income", ["Total Revenue", "Operating Revenue"]),
    "ebit": ("income", ["EBIT"]),
    "depreciation": ("income", ["Reconciled Depreciation"]),
    "net_income": ("income", ["Net Income"]),
    "total_assets": ("balance", ["Total Assets"]),
    "current_liabilities": ("balance", ["Current Liabilities"]),
    "total_equity": ("balance", ["Stockholders Equity"]),
    "total_debt": ("balance", ["Total Debt"]),
    "cash": ("balance", ["Cash Cash Equivalents And Short Term Investments"]),
    "shares": ("balance", ["Ordinary Shares Number"]),
    "cfo": ("cashflow", ["Operating Cash Flow"]),
    "capex": ("cashflow", ["Capital Expenditure"]),
}

# Banks, NBFCs and insurers have no EBITDA in the usual sense, so they need other lines.
_FINANCIAL = {
    "net_income": ("income", ["Net Income"]),
    "total_assets": ("balance", ["Total Assets"]),
    "total_equity": ("balance", ["Stockholders Equity"]),
    "shares": ("balance", ["Ordinary Shares Number"]),
}
_INTEREST = {
    "interest_income": ("income", ["Interest Income"]),
    "interest_expense": ("income", ["Interest Expense"]),
    "loans": ("balance", ["Net Loan"]),
}
_INCOME = {"revenue": ("income", ["Total Revenue", "Operating Revenue"])}
_DEBT = {"total_debt": ("balance", ["Total Debt"])}
_CLAIMS = {"claims": ("income", ["Net Policyholder Benefits And Claims"])}

# For each kind of company: the lines it must have, and the ones that may be missing.
LINES = {
    "company": (YEARLY_LINES, {}),
    "bank": ({**_FINANCIAL, **_INTEREST, **_DEBT}, {}),
    "nbfc": ({**_FINANCIAL, **_INCOME, **_DEBT}, _INTEREST),
    "insurer": ({**_FINANCIAL, **_INCOME}, {**_DEBT, **_CLAIMS}),
}


class IncompleteData(Exception):
    """Yahoo answered, but something we need is missing."""


def read_line(table, names, date):
    """One number from a Yahoo table, or None if it is missing."""
    for name in names:
        if name in table.index and date in table.columns:
            value = table.loc[name, date]
            if pd.notna(value):
                return float(value)
    return None


def fill_cash_total(balance):
    """Fills a blank cash total by adding its two parts.

    On some GitHub machines Yahoo leaves this total blank. For a few companies
    the parts don't add up to Yahoo's total, so we only do this if they do in
    every other year of the same company that has all three numbers.
    """
    total = "Cash Cash Equivalents And Short Term Investments"
    parts = ["Cash And Cash Equivalents", "Other Short Term Investments"]
    if not all(name in balance.index for name in [total, *parts]):
        return balance
    added = balance.loc[parts[0]] + balance.loc[parts[1]]  # blank if a part is blank
    known = balance.loc[total].notna() & added.notna()
    gaps = (added[known] - balance.loc[total][known]).abs()
    if known.any() and (gaps <= balance.loc[total][known].abs() * 0.001).all():
        balance = balance.copy()
        balance.loc[total] = balance.loc[total].fillna(added)
    return balance


def latest_share_count(stock):
    """The newest number in Yahoo's share-count history, or None.

    Used when Yahoo's summary page leaves the share count out, which happens on
    some GitHub machines. Checked on 106 companies: within 0.1% of the usual one.
    """
    history = stock.get_shares_full(start=date.today() - timedelta(days=548))
    history = history.dropna() if history is not None else []
    return int(history.iloc[-1]) if len(history) else None


def average_rate(rates, start, end):
    """Average rupees per dollar between two dates."""
    return float(rates[(rates.index > start) & (rates.index <= end)].mean())


def read_years(tables, rates, kind="company"):
    """The complete financial years, oldest first."""
    needed, optional = LINES[kind]
    dates = sorted(tables["income"].columns)
    if not dates:
        raise IncompleteData("Yahoo has no annual accounts")

    years = []
    for date in dates:
        year = {
            name: read_line(tables[table], yahoo_names, date)
            for name, (table, yahoo_names) in {**needed, **optional}.items()
        }
        missing = [name for name in needed if year[name] is None]
        if missing and date == dates[-1]:
            raise IncompleteData(
                f"latest year ({date:%b %Y}) is missing {', '.join(missing)}"
            )
        if missing:
            continue  # an older year with gaps: leave that year out

        year["period_end"] = date.date()
        # Optional: profit without one-off items, used to spot distorted years.
        year["normalized_income"] = read_line(
            tables["income"], ["Normalized Income"], date
        )
        year["normalized_ebitda"] = read_line(
            tables["income"], ["Normalized EBITDA"], date
        )
        year["used_operating_revenue"] = (
            read_line(tables["income"], ["Total Revenue"], date) is None
        )
        # Rupees per dollar, for companies that report in dollars.
        year["average_rate"] = average_rate(
            rates, date - pd.DateOffset(years=1), date
        )
        year["closing_rate"] = float(rates[rates.index <= date].iloc[-1])
        years.append(year)

    if len(years) < MIN_YEARS:
        raise IncompleteData(f"it has {len(years)} complete year{'s' * (len(years) != 1)} of accounts and needs {MIN_YEARS}")
    return years


def read_quarters(table):
    """Profit for the four most recent quarters, newest first."""
    quarters = []
    for date in sorted(table.columns, reverse=True):
        profit = read_line(table, ["Net Income"], date)
        if profit is not None:
            quarters.append(
                {
                    "period_end": date.date(),
                    "net_income": profit,
                    "normalized_income": read_line(table, ["Normalized Income"], date),
                }
            )
    return quarters[:4]


def latest_equity(table):
    """The newest shareholders' equity in the quarterly balance sheets, or None."""
    for day in sorted(table.columns, reverse=True):
        value = read_line(table, ["Stockholders Equity"], day)
        if value is not None:
            return {"date": day.date(), "value": value}
    return None


def download_company(ticker):
    """Yahoo's own answers for one company, untouched."""
    stock = yf.Ticker(ticker)
    raw = {
        "info": stock.info,
        "income": stock.income_stmt,
        "balance": stock.balance_sheet,
        "cashflow": stock.cashflow,
        "q_income": stock.quarterly_income_stmt,
        "q_balance": stock.quarterly_balance_sheet,
    }
    if not raw["info"].get("sharesOutstanding"):
        raw["info"] = {**raw["info"], "sharesOutstanding": latest_share_count(stock)}
        print(f"{ticker}: share count taken from Yahoo's share history")
    return raw


def arrange_company(ticker, raw, rates):
    """Picks out what we need from Yahoo's answers. Raises IncompleteData if it isn't there."""
    info, kind = raw["info"], UNIVERSE[ticker]["kind"]
    needed = {
        "price": "currentPrice",
        "shares": "sharesOutstanding",
        "high_52w": "fiftyTwoWeekHigh",
        "low_52w": "fiftyTwoWeekLow",
        "price_time": "regularMarketTime",
    }
    basics = {name: info.get(yahoo_name) for name, yahoo_name in needed.items()}
    missing = [name for name, value in basics.items() if not value]
    if missing:
        raise IncompleteData(f"no {', '.join(missing)}")

    tables = {"income": raw["income"], "balance": fill_cash_total(raw["balance"]), "cashflow": raw["cashflow"]}
    today = rates.index[-1]
    return {
        **basics,
        "ticker": ticker,
        "industry": info.get("industry"),
        "about": info.get("longBusinessSummary"),
        "as_of": datetime.fromtimestamp(basics["price_time"], ZoneInfo("Asia/Kolkata")).date(),
        "dividend_per_share": info.get("dividendRate"),
        # Yahoo's own figures. Used only to double-check ours.
        "yahoo_eps": info.get("trailingEps"),
        "yahoo_pe": info.get("trailingPE"),
        "yahoo_market_cap": info.get("marketCap"),
        "yahoo_book_value": info.get("bookValue"),
        "currency_label": info.get("financialCurrency"),
        "last_12m_rate": average_rate(rates, today - pd.DateOffset(years=1), today),
        "years": read_years(tables, rates, kind),
        "quarters": read_quarters(raw["q_income"]),
        # Always read, to double-check the yearly accounts. Banks, NBFCs and insurers raise money
        # often, so they also use it for book value.
        "latest_equity": latest_equity(raw["q_balance"]),
    }


def fetch_company(ticker, rates):
    """Everything we need for one company. Raises IncompleteData if it can't."""
    return arrange_company(ticker, download_company(ticker), rates)


def fetch_rates():
    """Daily rupees per dollar for the last six years."""
    rates = yf.Ticker("INR=X").history(period="6y")["Close"].dropna()
    if rates.empty:
        raise RuntimeError("Could not download the dollar-rupee rate from Yahoo.")
    rates.index = rates.index.tz_localize(None)
    return rates


def in_batches(job, tickers, workers=WORKERS):
    """Runs a download for every ticker, a batch at a time, resting in between."""
    tickers = list(tickers)
    for start in range(0, len(tickers), BATCH):
        if start:
            time.sleep(BATCH_PAUSE)
        with ThreadPoolExecutor(workers) as pool:
            yield from pool.map(job, tickers[start:start + BATCH])
        if len(tickers) > BATCH:
            print(f"  {min(start + BATCH, len(tickers))} of {len(tickers)}", flush=True)


def fetch_prices(tickers):
    """Daily prices (oldest first) and share splits for each ticker.

    Yahoo restates old prices after a split or bonus issue, so we download the
    whole period every time instead of only the newest day. Dividends are not
    adjusted for, so these are the prices people actually saw.
    """

    def attempt(ticker):
        for number in range(1, ATTEMPTS + 1):
            try:
                table = yf.Ticker(ticker).history(
                    start=date.today() - timedelta(days=PRICE_DAYS), auto_adjust=False
                )
                table = table.dropna(subset=["Open", "High", "Low", "Close"])
                if len(table):
                    splits = table["Stock Splits"]
                    return ticker, {
                        "days": [
                            {
                                "date": day.date(),
                                "open": float(row["Open"]),
                                "high": float(row["High"]),
                                "low": float(row["Low"]),
                                "close": float(row["Close"]),
                            }
                            for day, row in table.iterrows()
                        ],
                        "splits": [
                            (day.date(), float(ratio))
                            for day, ratio in splits[splits > 0].items()
                        ],
                    }
            except Exception:  # treated the same as an empty answer
                pass
            if number < ATTEMPTS:
                time.sleep(2 * number)
        return ticker, {"days": [], "splits": []}

    return dict(in_batches(attempt, tickers))


def fetch_latest(tickers):
    """The last few days of prices for every ticker, for the daily run.

    One request per company instead of six. Returns the same shape as fetch_prices.
    """
    latest = {}
    tickers = list(tickers)
    for start in range(0, len(tickers), BATCH):
        if start:
            time.sleep(BATCH_PAUSE / 4)  # these are light, so a shorter rest is enough
        batch = tickers[start:start + BATCH]
        for number in range(1, ATTEMPTS + 1):
            table = yf.download(batch, period="7d", auto_adjust=False, actions=True, group_by="ticker",
                                threads=WORKERS, progress=False)
            for ticker in batch:
                days = table[ticker] if ticker in table.columns.get_level_values(0) else pd.DataFrame()
                days = days.dropna(subset=["Open", "High", "Low", "Close"]) if len(days) else days
                if len(days):
                    latest[ticker] = {
                        "days": [
                            {"date": day.date(), "open": float(row["Open"]), "high": float(row["High"]),
                             "low": float(row["Low"]), "close": float(row["Close"])}
                            for day, row in days.iterrows()
                        ],
                        "splits": [(day.date(), float(ratio)) for day, ratio in days["Stock Splits"].items() if ratio > 0],
                    }
            batch = [ticker for ticker in batch if ticker not in latest]
            if not batch:
                break
            time.sleep(4 * number)
    return latest


def fetch_all(tickers):
    """Downloads every company. Returns (data by ticker, failures by ticker)."""
    rates = fetch_rates()

    def attempt(ticker):
        for number in range(1, ATTEMPTS + 1):
            try:
                return ticker, fetch_company(ticker, rates), None
            except IncompleteData as error:
                reason = str(error)
            except Exception as error:  # one bad company must not stop the rest
                reason = f"download failed: {str(error) or type(error).__name__}"
                # Yahoo sometimes returns blanks when busy, so wait and retry.
                if number < ATTEMPTS:
                    time.sleep(2 * number)
        return ticker, None, reason

    data, failures = {}, {}

    def download(some_tickers, workers):
        for ticker, company, reason in in_batches(attempt, some_tickers, workers):
            if company:
                data[ticker] = company
                failures.pop(ticker, None)
            else:
                failures[ticker] = reason

    download(tickers, WORKERS)
    if failures:  # Yahoo may just have been busy, so try once more, gently
        print(f"Trying {len(failures)} again in {RETRY_PAUSE}s: {', '.join(failures)}")
        time.sleep(RETRY_PAUSE)
        download(list(failures), 2)
    return data, failures
