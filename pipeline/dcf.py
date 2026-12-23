"""Discounted cash flow (DCF): what a company is worth from its own future cash.

The peer method asks "what do similar companies trade at?". A DCF asks "what is
the cash this company should make worth today?". It depends heavily on its
assumptions, so they are all here in one place, with sources, and the website
shows how the answer changes when they do.

The method: cash flow = operating profit after tax, less what must be put back into
the business to grow. A company earning 25% on its capital must reinvest 40% of its
profit to grow 10% (10 / 25). When growth slows, it needs to reinvest less. New
investment is assumed to earn at least the discount rate: a company that couldn't
manage that would do better to pay the money out.

Like compute.py, everything here is pure: numbers in, numbers out.
"""

# --- Assumptions. Check these a few times a year --------------------------------

# India's 10-year government bond yield, 16 December 2026 (5paisa).
BOND_YIELD = 0.072
# From Aswath Damodaran's country table, 5 January 2026: how much of that yield is
# the risk of India not paying, and the extra return shares should earn over a
# risk-free investment. The first is taken off, or that risk is counted twice.
DEFAULT_SPREAD = 0.0187
EQUITY_RISK_PREMIUM = 0.0708
RISK_FREE = BOND_YIELD - DEFAULT_SPREAD

LOAN_SPREAD = 0.01  # our assumption: large companies borrow at 1 point over the government
TAX_RATE = 0.2517  # India's standard company tax rate, with surcharge and cess
TERMINAL_GROWTH = 0.045  # growth for ever after year 10. Must stay below RISK_FREE
GROWTH_LIMITS = (0.03, 0.15)  # no company is assumed to grow 40% a year for five years
MIN_SHARE_OF_PRICE = 0.1  # below this, the price is about profits the company doesn't make yet
SEARCH = range(-20, 61)  # % growth rates tried when asking what the price needs

YEARS_AT_FIRST_GROWTH = 5
YEARS = 10

# How far the low and high cases, and the grid on the website, move each input.
DISCOUNT_STEP = 0.01
TERMINAL_STEP = 0.005


# --- Inputs ---------------------------------------------------------------------


def beta(days, index_days):
    """How much the share moves when the whole market moves 1%, from 2 years of weeks. The
    market is NSE's index of its largest companies (INDEX in run.py).

    Pulled a third of the way towards 1, because extreme betas tend not to last
    (the "Blume adjustment").
    """
    index = {day["date"]: day["close"] for day in index_days}
    both = [(day["close"], index[day["date"]]) for day in days if day["date"] in index]
    weekly = both[::-5][:105][::-1]  # every 5th trading day, counting back from today
    if len(weekly) < 60:
        return None
    share = [b[0] / a[0] - 1 for a, b in zip(weekly, weekly[1:])]
    market = [b[1] / a[1] - 1 for a, b in zip(weekly, weekly[1:])]
    mean_s, mean_m = sum(share) / len(share), sum(market) / len(market)
    covariance = sum((s - mean_s) * (m - mean_m) for s, m in zip(share, market))
    variance = sum((m - mean_m) ** 2 for m in market)
    return 2 / 3 * covariance / variance + 1 / 3


def cost_of_equity(company_beta):
    return RISK_FREE + company_beta * EQUITY_RISK_PREMIUM


def wacc(equity_cost, market_cap_cr, debt_cr):
    """Average cost of the company's money: shares and loans, by how much of each."""
    debt_cost = (BOND_YIELD + LOAN_SPREAD) * (1 - TAX_RATE)
    total = market_cap_cr + debt_cr
    return equity_cost * market_cap_cr / total + debt_cost * debt_cr / total


def base_profit(latest, one_off_cr=0):
    """Latest operating profit after tax, without large one-off gains."""
    return (latest["ebit_cr"] - one_off_cr) * (1 - TAX_RATE)


def return_on_capital(profit, latest):
    return profit / (latest["total_assets_cr"] - latest["current_liabilities_cr"])


def return_on_new_investment(capital_return, discount):
    return max(capital_return, discount)


def first_growth(financials, new_return):
    """Yearly revenue growth over the years we have, kept within sensible limits.
    Also no more than the return on new investment: beyond that, it needs outside money."""
    first, last = financials[0], financials[-1]
    years = last["fiscal_year"] - first["fiscal_year"]
    past = (last["revenue_cr"] / first["revenue_cr"]) ** (1 / years) - 1
    return min(max(past, GROWTH_LIMITS[0]), GROWTH_LIMITS[1], new_return)


# --- The calculation ------------------------------------------------------------


def growth_path(start, end):
    """Growth for each year: flat for 5 years, then sliding evenly down to the end rate."""
    slide = YEARS - YEARS_AT_FIRST_GROWTH
    return [
        start if n <= YEARS_AT_FIRST_GROWTH else start + (end - start) * (n - YEARS_AT_FIRST_GROWTH) / slide
        for n in range(1, YEARS + 1)
    ]


def project(profit, capital_return, start_growth, discount, terminal_growth):
    """Profit, cash flow and its value today, for each of the 10 years."""
    rates = growth_path(start_growth, terminal_growth)
    new_return = return_on_new_investment(capital_return, discount)
    rows = []
    for n, rate in enumerate(rates, start=1):
        profit *= 1 + rate
        # This year's reinvestment pays for next year's growth.
        next_rate = rates[n] if n < YEARS else terminal_growth
        cash = profit * (1 - next_rate / new_return)
        rows.append({"year": n, "growth": rate, "profit_cr": profit, "fcf_cr": cash,
                     "value_today_cr": cash / (1 + discount) ** n})
    return rows


def value_per_share(profit, capital_return, start_growth, discount, terminal_growth, debt_cr, shares_cr):
    rows = project(profit, capital_return, start_growth, discount, terminal_growth)
    # Everything after year 10, as one amount (the Gordon growth formula).
    later = rows[-1]["fcf_cr"] * (1 + terminal_growth) / (discount - terminal_growth)
    business = sum(row["value_today_cr"] for row in rows) + later / (1 + discount) ** YEARS
    # Debt, not net debt: operating profit here includes income from cash, so
    # the value of that cash is already counted.
    return (business - debt_cr) / shares_cr


def growth_in_price(price, near, value):
    """The first-5-year growth that gives today's price, or None if no rate from
    -20% to 60% does. value is a function of growth. If two rates fit, takes the
    one nearer to our own assumption."""
    answers = []
    for step in SEARCH:
        low, high = step / 100, (step + 1) / 100
        if (value(low) < price) == (value(high) < price):
            continue
        rising = value(low) < price
        for _ in range(40):  # halve the gap again and again
            middle = (low + high) / 2
            if (value(middle) < price) == rising:
                low = middle
            else:
                high = middle
        answers.append((low + high) / 2)
    return min(answers, key=lambda g: abs(g - near), default=None)


def compute_dcf(company, company_beta, no_dcf=None):
    """One row for the dcf table. If a DCF makes no sense, only the reason is filled in."""
    snapshot, financials, inputs = company["snapshot"], company["financials"], company["inputs"]
    row = {
        "ticker": snapshot["ticker"],
        "as_of": snapshot["as_of"],
        **dict.fromkeys([
            "beta", "cost_of_equity", "discount_rate", "base_profit_cr", "return_on_capital",
            "first_growth", "terminal_growth", "debt_cr", "shares_cr", "value_low", "value_mid", "value_high", "growth_in_price",
            "years", "grid",
        ]),
    }
    if no_dcf:
        return {**row, "method_note": no_dcf}
    if company_beta is None:
        return {**row, "method_note": "No DCF: the share has traded for too short a time to measure its risk."}
    latest = financials[-1]
    profit = base_profit(latest, latest["ebitda_cr"] - inputs["usable_ebitda_cr"])
    capital_return = return_on_capital(profit, latest)
    if capital_return < TERMINAL_GROWTH + TERMINAL_STEP:
        return {**row, "method_note": "No DCF: it earns so little on its capital today that its current profit says little about its future."}

    equity_cost = cost_of_equity(company_beta)
    discount = wacc(equity_cost, snapshot["market_cap_cr"], latest["total_debt_cr"])
    growth = first_growth(financials, return_on_new_investment(capital_return, discount))
    debt, shares = latest["total_debt_cr"], inputs["shares_cr"]

    grid = [
        {
            "discount_rate": discount + d * DISCOUNT_STEP,
            "values": [
                {
                    "terminal_growth": TERMINAL_GROWTH + t * TERMINAL_STEP,
                    "value": value_per_share(
                        profit, capital_return, growth, discount + d * DISCOUNT_STEP,
                        TERMINAL_GROWTH + t * TERMINAL_STEP, debt, shares,
                    ),
                }
                for t in (-1, 0, 1)
            ],
        }
        for d in (-1, 0, 1)
    ]
    low, mid, high = (grid[r]["values"][c]["value"] for r, c in ((2, 0), (1, 1), (0, 2)))
    if low <= 0:
        return {**row, "method_note": "No DCF: its debt is as large as the value of its forecast cash flow."}

    if mid < snapshot["price"] * MIN_SHARE_OF_PRICE:
        return {**row, "method_note": "No DCF: the forecast starts from today's profit, which is so small next to the share price that the answer would say little."}

    return {
        **row,
        "beta": company_beta,
        "cost_of_equity": equity_cost,
        "discount_rate": discount,
        "base_profit_cr": profit,
        "return_on_capital": capital_return,
        "first_growth": growth,
        "terminal_growth": TERMINAL_GROWTH,
        "debt_cr": debt,
        "shares_cr": shares,
        "value_low": low,
        "value_mid": mid,
        "value_high": high,
        "growth_in_price": growth_in_price(
            snapshot["price"], growth,
            lambda g: value_per_share(profit, capital_return, g, discount, TERMINAL_GROWTH, debt, shares),
        ),
        "years": project(profit, capital_return, growth, discount, TERMINAL_GROWTH),
        "grid": grid,
        "method_note": "Profit grows at the company's past revenue growth (3% to 15%) for 5 years, then "
        "slows to 4.5% by year 10. Growth is paid for out of profit, and new investment earns the "
        "company's return on capital, or the discount rate if that is higher.",
    }
