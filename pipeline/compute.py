"""Step 2 of the pipeline: calculate every ratio, growth rate and valuation.

This is where the ratios and multiples are worked out (dcf.py and peers.py do the rest). The AI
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


# --- Ratios: the formulas in pipeline/CLAUDE.md --------------------------------------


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


# --- From a price to multiples --------------------------------------------------


def make_snapshot(ticker, as_of, price, high_52w, low_52w, inputs):
    """The day's row of prices and multiples.

    inputs holds what changes only when new accounts come out: earnings per share, equity,
    debt and so on. The weekly run works those out and saves them. The daily run only has
    new prices, and uses the saved ones.
    """
    market_cap_cr = price * inputs["shares_cr"]
    net_debt_cr = inputs["net_debt_cr"]
    return {
        "ticker": ticker,
        "as_of": as_of,
        "price": price,
        "market_cap_cr": market_cap_cr,
        "pe": multiple(price, inputs["eps"]),
        "pb": multiple(market_cap_cr, inputs["equity_cr"]),
        "ev_ebitda": None if net_debt_cr is None else multiple(market_cap_cr + net_debt_cr, inputs["usable_ebitda_cr"]),
        "dividend_yield": divide(inputs["dividend_per_share"], price),
        "high_52w": high_52w,
        "low_52w": low_52w,
    }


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

    # Today's share count, not the year-end one, so that bonus issues since then don't
    # distort anything per share.
    inputs = {
        "eps": eps,
        "equity_cr": latest["total_equity_cr"],
        "shares_cr": shares / CRORE,
        "usable_ebitda_cr": usable_ebitda,
        "net_debt_cr": net_debt(latest["total_debt_cr"], latest["cash_cr"]),
        "dividend_per_share": raw["dividend_per_share"],
    }
    snapshot = make_snapshot(raw["ticker"], raw["as_of"], price, raw["high_52w"], raw["low_52w"], inputs)
    pe = snapshot["pe"]

    if eps is None:
        notes.append("No P/E: the last four quarters are incomplete.")
    elif eps <= 0:
        notes.append("No P/E: loss over the last four quarters.")
    elif raw["yahoo_pe"] and profit == reported and abs(pe / raw["yahoo_pe"] - 1) > 0.15:
        notes.append(f"Our P/E ({pe:.1f}) differs from Yahoo's own ({raw['yahoo_pe']:.1f}).")

    return {
        "snapshot": snapshot,
        "financials": financials,
        "ratios": make_ratios(financials),
        "notes": notes,
        "inputs": inputs,
    }


def nothing_worked(peer_snapshots):
    if len(peer_snapshots) < MIN_PEERS:
        return f"No fair value: fewer than {MIN_PEERS} similar companies to compare with."
    return "No fair value: neither method gave a usable value."


def by_method(ranges):
    """Each method's own fair value range, for the chart that compares them."""
    return [
        {"name": name, "low": values[0], "mid": values[1], "high": values[2]}
        for name, values in ranges.items()
        if values
    ]


def compute_valuation(company, peer_snapshots, no_valuation=None):
    """Fair value range per share, from what the market pays for peers."""
    pe_range = peer_range([peer["pe"] for peer in peer_snapshots])
    ev_range = peer_range([peer["ev_ebitda"] for peer in peer_snapshots])

    inputs = company["inputs"]
    from_pe = fair_values_from_pe(pe_range, inputs["eps"])
    from_ev = fair_values_from_ev_ebitda(
        ev_range, inputs["usable_ebitda_cr"], inputs["net_debt_cr"], inputs["shares_cr"]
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
        note = nothing_worked(peer_snapshots)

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
        "by_method": [] if no_valuation else by_method({"Peer P/E": from_pe, "Peer EV/EBITDA": from_ev}),
        "method_note": note,
    }


# --- Banks, NBFCs and insurers ---------------------------------------------------
# Money is their raw material, so EBITDA, ROCE and free cash flow mean little for them. These
# are the measures that do. "Financial" below means any of the three.

FINANCIAL = ("bank", "nbfc", "insurer")


def net_interest_income(interest_income, interest_expense):
    """What a lender earns on loans, less what it pays for its money."""
    if interest_income is None or interest_expense is None:
        return None
    return interest_income - interest_expense


def net_interest_margin(nii, assets, assets_last_year):
    """On all assets, because Yahoo doesn't say which ones earn interest. Banks
    quote it on interest-earning assets only, so their own figure is higher."""
    return divide(nii, average(assets, assets_last_year))


def roa(net_income, assets, assets_last_year):
    return divide(net_income, average(assets, assets_last_year))


def equity_to_assets(equity, assets):
    """How much of the balance sheet is the owners' own money. More is safer."""
    return divide(equity, assets)


def claims_to_income(claims, income):
    """An insurer's claims and benefits as a share of its whole income. Not the "claims ratio"
    insurers quote, which is on premiums only: Yahoo doesn't show those separately."""
    return divide(claims, income)


# An NBFC should earn most of its income as interest. For some of them Yahoo files nearly all
# of it under another name, and shows Rs 189 crore of interest on Rs 11,147 crore of income.
MIN_INTEREST_SHARE = 0.4


def interest_is_usable(years):
    """Does Yahoo's split of an NBFC's income into interest look right, in every year?"""
    return all(
        year.get("interest_income") is not None
        and year.get("interest_expense") is not None
        and year["interest_income"] >= year["revenue"] * MIN_INTEREST_SHARE
        for year in years
    )


def in_crore(value):
    return None if value is None else value / CRORE


def make_financial_accounts(raw, kind):
    """Yearly line items in Rs crore, for a bank, NBFC or insurer. Oldest first."""
    interest = kind == "bank" or (kind == "nbfc" and interest_is_usable(raw["years"]))
    rows = []
    for year in raw["years"]:
        row = {
            "ticker": raw["ticker"],
            "fiscal_year": year["period_end"].year,
            "period_end": year["period_end"],
            "net_income_cr": in_crore(year["net_income"]),
            "total_assets_cr": in_crore(year["total_assets"]),
            "total_equity_cr": in_crore(year["total_equity"]),
            "total_debt_cr": in_crore(year.get("total_debt")),
            "shares_cr": in_crore(year["shares"]),
            "source": SOURCE,
        }
        if kind != "bank":
            row["revenue_cr"] = in_crore(year["revenue"])
        if kind != "insurer":
            row["loans_cr"] = in_crore(year.get("loans"))
        if interest:
            row["interest_income_cr"] = in_crore(year["interest_income"])
            row["nii_cr"] = in_crore(net_interest_income(year["interest_income"], year["interest_expense"]))
        if kind == "insurer":
            row["claims_cr"] = in_crore(year.get("claims"))
        rows.append(row)
    return rows


def make_financial_ratios(accounts, kind):
    rows = []
    for i, now in enumerate(accounts):
        last = accounts[i - 1] if i > 0 else {}
        if last and not 350 <= (now["period_end"] - last["period_end"]).days <= 380:
            last = {}
        row = {
            "ticker": now["ticker"],
            "fiscal_year": now["fiscal_year"],
            "roa": roa(now["net_income_cr"], now["total_assets_cr"], last.get("total_assets_cr")),
            "roe": roe(now["net_income_cr"], now["total_equity_cr"], last.get("total_equity_cr")),
            "equity_to_assets": equity_to_assets(now["total_equity_cr"], now["total_assets_cr"]),
            "pat_growth": growth(now["net_income_cr"], last.get("net_income_cr")),
        }
        if kind != "insurer":
            row["nim"] = net_interest_margin(now.get("nii_cr"), now["total_assets_cr"], last.get("total_assets_cr"))
            row["nii_growth"] = growth(now.get("nii_cr"), last.get("nii_cr"))
            row["loan_growth"] = growth(now["loans_cr"], last.get("loans_cr"))
        if kind != "bank":
            row["revenue_growth"] = growth(now["revenue_cr"], last.get("revenue_cr"))
            row["net_margin"] = net_margin(now["net_income_cr"], now["revenue_cr"])
        if kind == "nbfc":  # a bank's deposits aren't in its debt, so this would flatter it
            row["debt_to_equity"] = debt_to_equity(now["total_debt_cr"], now["total_equity_cr"])
        if kind == "insurer":
            row["claims_to_income"] = claims_to_income(now["claims_cr"], now["revenue_cr"])
        rows.append(row)
    return rows


def compute_financial(raw, kind):
    """The same job as compute_company, for a bank, NBFC or insurer."""
    notes = []
    if raw["currency_label"] != "INR":
        raise ValueError(f"accounts may not be in rupees ({raw['currency_label']})")
    price, shares = raw["price"], raw["shares"]
    accounts = make_financial_accounts(raw, kind)
    latest = accounts[-1]
    if kind == "nbfc" and "nii_cr" not in latest:
        notes.append("Yahoo doesn't show this lender's interest income properly, so net interest margin isn't available.")

    for year in raw["years"][-2:]:
        if without_one_offs(year["net_income"], year["normalized_income"]) != year["net_income"]:
            notes.append(
                f"FY{year['period_end'].year} profit includes a large one-off gain, which "
                "distorts ROA, ROE and profit growth."
            )

    reported = last_four_quarters(raw["quarters"], "net_income")
    profit = without_one_offs(reported, last_four_quarters(raw["quarters"], "normalized_income"))
    if profit is not None:
        eps = profit / shares
        if profit != reported:
            notes.append("One-off gains removed from profit for P/E.")
    else:  # Yahoo has too few quarters for some banks, but still gives an EPS
        eps = raw["yahoo_eps"]
        notes.append("Yahoo's quarterly accounts are incomplete, so P/E uses Yahoo's own EPS.")

    new_shares = shares / raw["years"][-1]["shares"] - 1
    if new_shares > 0.10:
        notes.append(
            f"The share count is up {new_shares:.0%} since the last year-end. The new money "
            "hasn't earned a full year of profit yet, so P/E looks high."
        )

    # Book value from the newest quarter if there is one, else the last year-end.
    newest = raw.get("latest_equity")
    if newest and newest["date"] >= latest["period_end"]:
        equity_cr, equity_date = newest["value"] / CRORE, newest["date"]
    else:
        equity_cr, equity_date = latest["total_equity_cr"], latest["period_end"]

    inputs = {
        "eps": eps,
        "equity_cr": equity_cr,
        "equity_month": f"{equity_date:%B %Y}",
        "shares_cr": shares / CRORE,
        "usable_ebitda_cr": None,
        "net_debt_cr": None,
        "dividend_per_share": raw["dividend_per_share"],
    }
    return {
        "snapshot": make_snapshot(raw["ticker"], raw["as_of"], price, raw["high_52w"], raw["low_52w"], inputs),
        "financials": accounts,
        "ratios": make_financial_ratios(accounts, kind),
        "notes": notes,
        "inputs": inputs,
    }


def compute_financial_valuation(company, peer_snapshots, no_valuation=None):
    """Fair value range from peers' P/E and P/B, the two multiples used for banks, NBFCs and insurers."""
    inputs = company["inputs"]
    pe_range = peer_range([peer["pe"] for peer in peer_snapshots])
    pb_range = peer_range([peer["pb"] for peer in peer_snapshots])
    # A multiple times a per-share figure, so the P/E function works for P/B too.
    from_pe = fair_values_from_pe(pe_range, inputs["eps"])
    from_pb = fair_values_from_pe(pb_range, inputs["equity_cr"] / inputs["shares_cr"])
    fair = None if no_valuation else combine(from_pe, from_pb)

    pe_text = "peer P/E x EPS of the last four quarters"
    pb_text = f"peer P/B x book value per share in {inputs['equity_month']}"
    if no_valuation:
        note = no_valuation
    elif from_pe and from_pb:
        note = f"Average of two methods: {pe_text}; and {pb_text}."
    elif fair:
        note = f"One method only: {pe_text if from_pe else pb_text}."
    else:
        note = nothing_worked(peer_snapshots)

    low, mid, high = fair or (None, None, None)
    p25, median, p75 = pe_range or (None, None, None)
    return {
        "ticker": company["snapshot"]["ticker"],
        "as_of": company["snapshot"]["as_of"],
        "peer_median_pe": median,
        "peer_p25_pe": p25,
        "peer_p75_pe": p75,
        "peer_median_pb": pb_range[1] if pb_range else None,
        "fair_value_low": low,
        "fair_value_mid": mid,
        "fair_value_high": high,
        "by_method": [] if no_valuation else by_method({"Peer P/E": from_pe, "Peer P/B": from_pb}),
        "method_note": note,
    }
