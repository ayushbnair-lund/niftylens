"""Step 2 of the pipeline: calculate every ratio, growth rate and valuation.

This is the only place in the project where financial maths happens. The AI
never calculates anything. Every function here is "pure": numbers in, numbers
out, no internet and no database. That makes each one easy to test.

Money is in Rs crore. Ratios are decimals (0.185 means 18.5%).
None means "not available". We never guess.
"""

from statistics import quantiles

CRORE = 10_000_000
MIN_PEERS = 3  # fewer than this is too few for a fair comparison
ONE_OFF_LIMIT = 1.25  # profit this far above normal counts as distorted
SOURCE = "Yahoo Finance via yfinance"


# --- Ratios: the formulas in CLAUDE.md --------------------------------------


def divide(top, bottom):
    """Division that gives None when the answer would be meaningless.

    Every divisor we use (revenue, equity, assets, last year's profit) must be
    above zero. Growth from a loss, or return on negative equity, has no
    sensible meaning.
    """
    if top is None or bottom is None or bottom <= 0:
        return None
    return top / bottom


def average(this_year, last_year):
    if this_year is None or last_year is None:
        return None
    return (this_year + last_year) / 2


def ebitda(ebit, depreciation):
    """Yahoo gives no EBITDA line for these companies, so we add it up."""
    return ebit + depreciation


def ebitda_margin(ebitda_cr, revenue):
    return divide(ebitda_cr, revenue)


def net_margin(net_income, revenue):
    return divide(net_income, revenue)


def roe(net_income, equity, equity_last_year):
    return divide(net_income, average(equity, equity_last_year))


def roce(ebit, total_assets, current_liabilities):
    return divide(ebit, total_assets - current_liabilities)


def debt_to_equity(total_debt, equity):
    return divide(total_debt, equity)


def free_cash_flow(cfo, capex):
    """Capex is a positive number here: money spent."""
    return cfo - capex


def fcf_margin(fcf, revenue):
    return divide(fcf, revenue)


def growth(this_year, last_year):
    change = divide(this_year, last_year)
    return None if change is None else change - 1


def asset_turnover(revenue, assets, assets_last_year):
    return divide(revenue, average(assets, assets_last_year))


# --- Multiples ----------------------------------------------------------------


def multiple(value, earnings):
    """P/E, P/B or EV/EBITDA. None if earnings are zero or negative."""
    return divide(value, earnings)


def net_debt(total_debt, cash):
    return total_debt - cash


def without_one_offs(reported, normalized):
    """Profit to use in a multiple.

    Selling a business can double one year's profit and make a share look
    cheap. If reported profit is more than 25% above Yahoo's figure without
    one-off items, use the figure without them. Otherwise keep reported profit.
    """
    if reported is None or normalized is None or reported <= 0:
        return reported
    return normalized if reported > normalized * ONE_OFF_LIMIT else reported


def last_four_quarters(quarters, field):
    """Adds up four quarters in a row, or None if there is a gap."""
    if len(quarters) != 4 or any(q[field] is None for q in quarters):
        return None
    days = (quarters[0]["period_end"] - quarters[-1]["period_end"]).days
    if not 260 <= days <= 290:  # nine months from the first to the last
        return None
    return sum(q[field] for q in quarters)


# --- Fair value from peers ----------------------------------------------------


def peer_range(multiples):
    """25th percentile, median and 75th percentile, or None if too few peers."""
    usable = [m for m in multiples if m is not None]
    if len(usable) < MIN_PEERS:
        return None
    return tuple(quantiles(usable, n=4, method="inclusive"))


def fair_values_from_pe(pe_range, eps):
    """Fair value per share = peer P/E x company EPS."""
    if pe_range is None or eps is None or eps <= 0:
        return None
    return tuple(pe * eps for pe in pe_range)


def fair_values_from_ev_ebitda(ev_range, ebitda_cr, net_debt_cr, shares_cr):
    """Fair value per share = (peer EV/EBITDA x EBITDA - net debt) / shares."""
    if ev_range is None or ebitda_cr is None or ebitda_cr <= 0:
        return None
    values = tuple((m * ebitda_cr - net_debt_cr) / shares_cr for m in ev_range)
    # Heavy debt can push this below zero. A share can't be worth less than
    # nothing, so the method has failed and we don't use it.
    return values if min(values) > 0 else None


def combine(first, second):
    """Average of the two methods, or whichever one worked."""
    worked = [values for values in (first, second) if values is not None]
    if not worked:
        return None
    return tuple(sum(values) / len(worked) for values in zip(*worked))


# --- Currency -----------------------------------------------------------------


def in_dollars(currency_label, profit_per_share, yahoo_eps, rate):
    """Are this company's accounts really in US dollars?

    Yahoo labels both Infosys and HCLTech "USD", but only Infosys's numbers are
    in dollars. So we compare profit per share with Yahoo's rupee EPS: if they
    are about equal, the accounts are already in rupees.
    """
    if currency_label == "INR":
        return False
    if profit_per_share and yahoo_eps:
        if 0.5 < profit_per_share / yahoo_eps < 2:
            return False
        if 0.5 < profit_per_share * rate / yahoo_eps < 2:
            return True
    raise ValueError(f"can't tell what currency the accounts are in ({currency_label})")


# --- Price history ------------------------------------------------------------


def fix_splits(days, splits):
    """Corrects old prices that Yahoo forgot to adjust for a split or bonus.

    After a 2-for-1 split, all older prices should be halved. Yahoo sometimes
    stops part of the way back, which looks like a crash. We only step in when
    Yahoo lists a split and, in the year up to it, the price opened lower by
    that same ratio (within 3%). Returns (days, True if anything was fixed).
    """
    fixed = False
    for split_date, ratio in splits:
        for i in range(1, len(days)):
            days_before = (split_date - days[i]["date"]).days
            drop = days[i - 1]["close"] / days[i]["open"]
            if 0 <= days_before <= 365 and abs(drop / ratio - 1) < 0.03:
                older = [
                    {k: v if k == "date" else v / ratio for k, v in day.items()}
                    for day in days[:i]
                ]
                days, fixed = older + days[i:], True
                break
    return days, fixed


def high_low_52w(days):
    """Highest and lowest price in the year up to the last day."""
    year = [d for d in days if (days[-1]["date"] - d["date"]).days <= 365]
    return max(d["high"] for d in year), min(d["low"] for d in year)


# --- Putting it together: one row per database table --------------------------


def make_financials(raw, dollars):
    """Yearly line items in Rs crore, oldest first."""
    rows = []
    for year in raw["years"]:
        # Money earned over the year uses the year's average exchange rate.
        # Balances on the last day use that day's rate.
        flow = (year["average_rate"] if dollars else 1) / CRORE
        balance = (year["closing_rate"] if dollars else 1) / CRORE

        cfo_cr = year["cfo"] * flow
        capex_cr = abs(year["capex"]) * flow  # Yahoo shows spending as negative
        rows.append(
            {
                "ticker": raw["ticker"],
                "fiscal_year": year["period_end"].year,
                "period_end": year["period_end"],
                "revenue_cr": year["revenue"] * flow,
                "ebitda_cr": ebitda(year["ebit"], year["depreciation"]) * flow,
                "ebit_cr": year["ebit"] * flow,
                "net_income_cr": year["net_income"] * flow,
                "total_assets_cr": year["total_assets"] * balance,
                "current_liabilities_cr": year["current_liabilities"] * balance,
                "total_equity_cr": year["total_equity"] * balance,
                "total_debt_cr": year["total_debt"] * balance,
                "cash_cr": year["cash"] * balance,
                "cfo_cr": cfo_cr,
                "capex_cr": capex_cr,
                "fcf_cr": free_cash_flow(cfo_cr, capex_cr),
                "shares_cr": year["shares"] / CRORE,
                "source": SOURCE + (" (converted from US dollars)" if dollars else ""),
            }
        )
    return rows


def make_ratios(financials):
    """Ratios for each year. The first year has no "last year" to compare with."""
    rows = []
    for i, now in enumerate(financials):
        last = financials[i - 1] if i > 0 else {}
        # If a year is missing in between, don't compare across the gap.
        if last and not 350 <= (now["period_end"] - last["period_end"]).days <= 380:
            last = {}
        rows.append(
            {
                "ticker": now["ticker"],
                "fiscal_year": now["fiscal_year"],
                "ebitda_margin": ebitda_margin(now["ebitda_cr"], now["revenue_cr"]),
                "net_margin": net_margin(now["net_income_cr"], now["revenue_cr"]),
                "roe": roe(now["net_income_cr"], now["total_equity_cr"], last.get("total_equity_cr")),
                "roce": roce(now["ebit_cr"], now["total_assets_cr"], now["current_liabilities_cr"]),
                "debt_to_equity": debt_to_equity(now["total_debt_cr"], now["total_equity_cr"]),
                "revenue_growth": growth(now["revenue_cr"], last.get("revenue_cr")),
                "pat_growth": growth(now["net_income_cr"], last.get("net_income_cr")),
                "fcf_margin": fcf_margin(now["fcf_cr"], now["revenue_cr"]),
                "asset_turnover": asset_turnover(now["revenue_cr"], now["total_assets_cr"], last.get("total_assets_cr")),
            }
        )
    return rows


def compute_company(raw):
    """All of one company's numbers except its fair value, which needs peers."""
    notes = []
    price, shares = raw["price"], raw["shares"]
    reported = last_four_quarters(raw["quarters"], "net_income")
    normalized = last_four_quarters(raw["quarters"], "normalized_income")

    dollars = in_dollars(
        raw["currency_label"],
        None if reported is None else reported / shares,
        raw["yahoo_eps"],
        raw["last_12m_rate"],
    )
    if dollars:
        notes.append("Accounts converted from US dollars to rupees.")

    financials = make_financials(raw, dollars)
    latest, latest_raw = financials[-1], raw["years"][-1]
    if any(year["used_operating_revenue"] for year in raw["years"]):
        notes.append("Yahoo has no Total Revenue, so Operating Revenue is used (slightly lower).")

    # The ratios use reported profit, as CLAUDE.md says. Warn when a one-off gain
    # in the latest year, or the year it is compared with, distorts them.
    for year in raw["years"][-2:]:
        if without_one_offs(year["net_income"], year["normalized_income"]) != year["net_income"]:
            notes.append(
                f"FY{year['period_end'].year} profit includes a large one-off gain, which "
                "distorts net margin, ROE and profit growth."
            )

    # P/E uses profit from the last four quarters, the usual market convention.
    profit = without_one_offs(reported, normalized)
    if profit != reported:
        notes.append("One-off gains removed from profit for P/E.")
    eps = None if profit is None else profit * (raw["last_12m_rate"] if dollars else 1) / shares

    # EV/EBITDA uses the last full year, because Yahoo has no quarterly
    # depreciation for many of these companies.
    normal_ebitda = latest_raw["normalized_ebitda"]
    if normal_ebitda is not None:
        normal_ebitda *= (latest_raw["average_rate"] if dollars else 1) / CRORE
    usable_ebitda = without_one_offs(latest["ebitda_cr"], normal_ebitda)
    if usable_ebitda != latest["ebitda_cr"]:
        notes.append("One-off gains removed from EBITDA for EV/EBITDA.")

    market_cap_cr = price * shares / CRORE
    net_debt_cr = net_debt(latest["total_debt_cr"], latest["cash_cr"])
    pe = multiple(price, eps)

    if eps is None:
        notes.append("No P/E: the last four quarters are incomplete.")
    elif eps <= 0:
        notes.append("No P/E: loss over the last four quarters.")
    elif raw["yahoo_pe"] and profit == reported and abs(pe / raw["yahoo_pe"] - 1) > 0.15:
        notes.append(f"Our P/E ({pe:.1f}) differs from Yahoo's own ({raw['yahoo_pe']:.1f}).")

    snapshot = {
        "ticker": raw["ticker"],
        "as_of": raw["as_of"],
        "price": price,
        "market_cap_cr": market_cap_cr,
        "pe": pe,
        "pb": multiple(market_cap_cr, latest["total_equity_cr"]),
        "ev_ebitda": multiple(market_cap_cr + net_debt_cr, usable_ebitda),
        "dividend_yield": divide(raw["dividend_per_share"], price),
        "high_52w": raw["high_52w"],
        "low_52w": raw["low_52w"],
    }
    return {
        "snapshot": snapshot,
        "financials": financials,
        "ratios": make_ratios(financials),
        "notes": notes,
        # Kept for the fair value step. Today's share count, not the year-end
        # one, so that bonus issues since then don't distort the result.
        "eps": eps,
        "usable_ebitda_cr": usable_ebitda,
        "net_debt_cr": net_debt_cr,
        "shares_cr": shares / CRORE,
    }


def compute_valuation(company, peer_snapshots, no_valuation=None):
    """Fair value range per share, from what the market pays for peers."""
    pe_range = peer_range([peer["pe"] for peer in peer_snapshots])
    ev_range = peer_range([peer["ev_ebitda"] for peer in peer_snapshots])

    from_pe = fair_values_from_pe(pe_range, company["eps"])
    from_ev = fair_values_from_ev_ebitda(
        ev_range, company["usable_ebitda_cr"], company["net_debt_cr"], company["shares_cr"]
    )
    fair = None if no_valuation else combine(from_pe, from_ev)

    year = company["financials"][-1]["fiscal_year"]
    pe_text = "peer P/E x EPS of the last four quarters"
    ev_text = f"peer EV/EBITDA x FY{year} EBITDA, less net debt"
    if no_valuation:
        note = no_valuation
    elif from_pe and from_ev:
        note = f"Average of two methods: {pe_text}; and {ev_text}."
    elif from_pe:
        note = f"One method only: {pe_text}. EV/EBITDA did not give a usable value."
    elif from_ev:
        note = f"One method only: {ev_text}. P/E did not give a usable value."
    else:
        note = "No fair value: neither method gave a usable value."

    low, mid, high = fair or (None, None, None)
    p25, median, p75 = pe_range or (None, None, None)
    return {
        "ticker": company["snapshot"]["ticker"],
        "as_of": company["snapshot"]["as_of"],
        "peer_median_pe": median,
        "peer_p25_pe": p25,
        "peer_p75_pe": p75,
        "peer_median_ev_ebitda": ev_range[1] if ev_range else None,
        "fair_value_low": low,
        "fair_value_mid": mid,
        "fair_value_high": high,
        "method_note": note,
    }
