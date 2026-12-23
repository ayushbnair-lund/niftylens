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

from universe import LENDERS

# yfinance prints its own errors. We collect and report failures ourselves.
logging.getLogger("yfinance").setLevel(logging.CRITICAL)

MIN_YEARS = 3  # a company needs at least this many complete years
ATTEMPTS = 3  # tries per company before giving up
WORKERS = 6  # companies downloaded at the same time
RETRY_PAUSE = 30  # seconds to wait before going back to the failures
PRICE_YEARS = 5  # how far back daily prices go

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

# Banks and NBFCs have no revenue or EBITDA in the usual sense, so they need other lines.
LENDER_LINES = {
    "interest_income": ("income", ["Interest Income"]),
    "interest_expense": ("income", ["Interest Expense"]),
    "net_income": ("income", ["Net Income"]),
    "total_assets": ("balance", ["Total Assets"]),
    "total_equity": ("balance", ["Stockholders Equity"]),
    "total_debt": ("balance", ["Total Debt"]),
    "loans": ("balance", ["Net Loan"]),
    "shares": ("balance", ["Ordinary Shares Number"]),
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
    some GitHub machines. Checked on all 106 companies: within 0.1% of the usual one.
    """
    history = stock.get_shares_full(start=date.today() - timedelta(days=548))
    history = history.dropna() if history is not None else []
    return int(history.iloc[-1]) if len(history) else None


def average_rate(rates, start, end):
    """Average rupees per dollar between two dates."""
    return float(rates[(rates.index > start) & (rates.index <= end)].mean())


def read_years(tables, rates, lines=YEARLY_LINES):
    """The complete financial years, oldest first."""
    dates = sorted(tables["income"].columns)
    if not dates:
        raise IncompleteData("Yahoo has no annual accounts")

    years = []
    for date in dates:
        year = {
            name: read_line(tables[table], yahoo_names, date)
            for name, (table, yahoo_names) in lines.items()
        }
        missing = [name for name, value in year.items() if value is None]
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
        raise IncompleteData(f"only {len(years)} complete years, need {MIN_YEARS}")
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


def latest_equity(stock):
    """The newest shareholders' equity, from the quarterly balance sheets, or None."""
    table = stock.quarterly_balance_sheet
    for day in sorted(table.columns, reverse=True):
        value = read_line(table, ["Stockholders Equity"], day)
        if value is not None:
            return {"date": day.date(), "value": value}
    return None


def fetch_company(ticker, rates):
    """Everything we need for one company. Raises IncompleteData if it can't."""
    stock = yf.Ticker(ticker)
    info = stock.info

    needed = {
        "price": "currentPrice",
        "shares": "sharesOutstanding",
        "high_52w": "fiftyTwoWeekHigh",
        "low_52w": "fiftyTwoWeekLow",
        "price_time": "regularMarketTime",
    }
    raw = {name: info.get(yahoo_name) for name, yahoo_name in needed.items()}
    if not raw["shares"]:
        raw["shares"] = latest_share_count(stock)
        print(f"{ticker}: share count taken from Yahoo's share history")
    missing = [name for name, value in raw.items() if not value]
    if missing:
        raise IncompleteData(f"no {', '.join(missing)}")

    tables = {
        "income": stock.income_stmt,
        "balance": fill_cash_total(stock.balance_sheet),
        "cashflow": stock.cashflow,
    }
    today = rates.index[-1]
    return {
        **raw,
        "ticker": ticker,
        "industry": info.get("industry"),
        "about": info.get("longBusinessSummary"),
        "as_of": datetime.fromtimestamp(
            raw["price_time"], ZoneInfo("Asia/Kolkata")
        ).date(),
        "dividend_per_share": info.get("dividendRate"),
        # Yahoo's own figures. Used only to double-check ours.
        "yahoo_eps": info.get("trailingEps"),
        "yahoo_pe": info.get("trailingPE"),
        "currency_label": info.get("financialCurrency"),
        "last_12m_rate": average_rate(rates, today - pd.DateOffset(years=1), today),
        "years": read_years(tables, rates, LENDER_LINES if ticker in LENDERS else YEARLY_LINES),
        "quarters": read_quarters(stock.quarterly_income_stmt),
        # Lenders raise money often, so year-end equity goes out of date quickly.
        "latest_equity": latest_equity(stock) if ticker in LENDERS else None,
    }


def fetch_rates():
    """Daily rupees per dollar for the last six years."""
    rates = yf.Ticker("INR=X").history(period="6y")["Close"].dropna()
    if rates.empty:
        raise RuntimeError("Could not download the dollar-rupee rate from Yahoo.")
    rates.index = rates.index.tz_localize(None)
    return rates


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
                    period=f"{PRICE_YEARS}y", auto_adjust=False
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

    with ThreadPoolExecutor(WORKERS) as pool:
        return dict(pool.map(attempt, tickers))


def fetch_all(tickers):
    """Downloads every company. Returns (data by ticker, failures by ticker)."""
    rates = fetch_rates()

    def attempt(ticker):
        for number in range(1, ATTEMPTS + 1):
            try:
                return ticker, fetch_company(ticker, rates), None
            except Exception as error:  # one bad company must not stop the rest
                reason = str(error) or type(error).__name__
                # Yahoo sometimes returns blanks when busy, so wait and retry.
                if number < ATTEMPTS:
                    time.sleep(2 * number)
        return ticker, None, reason

    data, failures = {}, {}

    def download(some_tickers, workers):
        with ThreadPoolExecutor(workers) as pool:
            for ticker, company, reason in pool.map(attempt, some_tickers):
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
