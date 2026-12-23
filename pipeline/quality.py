"""The quality gate: is a company's data good enough to show?

Yahoo's data is free and mostly right, but not always. Before a company can be researched, its
figures are checked against each other. There are three results:

    ok      nothing looks wrong
    marked  usable, with a warning that the page and the AI both show
    hidden  too incomplete or too odd to trust. The site says it isn't covered yet

Only a full year of real results counts, so a company that listed or split off months ago waits.

The limits were set by comparing Yahoo with Screener on companies that looked odd and on a
random sample. Every reason is saved in the database.
"""

import compute

OK, MARKED, HIDDEN = "ok", "marked", "hidden"

OLD_PRICE_DAYS = 7
OLD_ACCOUNTS_DAYS = 550  # 18 months. A year's accounts are normally out 5 months after it ends
LATE_ACCOUNTS_DAYS = 400
LATE_QUARTER_DAYS = 160  # a quarter's results are due 45 days after it ends (60 for the last one)

FULL_YEAR = 245  # trading days
SPLIT_DAYS = 14  # Yahoo can take a few days to update its share count after a split
SHARES_LOST = 0.7  # today's share count under 70% of the year-end one
EPS_FAR_OFF = 1.8  # our profit per share is 1.8 times Yahoo's, or the reverse
SHRUNK = 0.6  # equity under 60% of the last year-end's: part of the company was split off
GREW = 1.5
CRASH = 0.45  # a one-day fall this big is nearly always a demerger, or a split Yahoo missed

ODD_MARGIN = 1  # operating profit larger than sales
ODD_NIM = (0.005, 0.20)


def far_apart(a, b, limit):
    """Is one more than `limit` times the other, or are the signs different?"""
    return a * b <= 0 or max(a / b, b / a) > limit


def biggest_fall(days):
    """The largest fall between two trading days, as (fraction, date), or None."""
    falls = [(1 - now["close"] / before["close"], now["date"]) for before, now in zip(days, days[1:])]
    return max(falls, default=None)


def check(raw, company, kind, days, splits, newest_price):
    """Returns (verdict, reasons).

    raw is what Yahoo said, company what we calculated from it, days and splits its price
    history, and newest_price the latest price date among all companies.
    """
    hide, mark = [], []
    latest, ratios, inputs = company["financials"][-1], company["ratios"][-1], company["inputs"]
    price_date = company["snapshot"]["as_of"]
    last_year = raw["years"][-1]

    # --- Is it recent?
    if (newest_price - price_date).days > OLD_PRICE_DAYS:
        hide.append(f"its latest price is from {price_date:%d %B %Y}")
    age = (price_date - latest["period_end"]).days
    if age > OLD_ACCOUNTS_DAYS:
        hide.append(f"its latest full-year accounts are from {latest['period_end']:%B %Y}")
    elif age > LATE_ACCOUNTS_DAYS:
        mark.append(f"Its latest full-year accounts are from {latest['period_end']:%B %Y}.")
    if raw["quarters"]:
        quarter = max(q["period_end"] for q in raw["quarters"])
        if len(days) < FULL_YEAR and compute.last_four_quarters(raw["quarters"], "net_income") is None:
            hide.append("it listed too recently to have a full year of quarterly results")
        elif (price_date - quarter).days > LATE_QUARTER_DAYS:
            mark.append(f"Yahoo's newest quarterly accounts are from {quarter:%B %Y}, so P/E is behind.")

    # --- Are the accounts possible?
    if latest["total_assets_cr"] <= 0 or latest["total_equity_cr"] > latest["total_assets_cr"]:
        hide.append("its balance sheet doesn't add up")
    if kind != "bank" and latest["revenue_cr"] <= 0:
        hide.append("it has no revenue")
    elif kind == "company" and ratios["ebitda_margin"] > ODD_MARGIN:
        hide.append("its operating profit is larger than its sales")
    nim = ratios.get("nim")
    if nim is not None and not ODD_NIM[0] < nim < ODD_NIM[1]:
        hide.append(f"its net interest margin of {nim:.1%} isn't believable")
    if latest["total_equity_cr"] <= 0:
        mark.append("It owes more than it owns, so ROE, debt to equity and P/B mean nothing.")

    # --- Does the share count fit the accounts?
    shares_now = raw["shares"] / last_year["shares"]
    if shares_now < SHARES_LOST:
        hide.append(f"Yahoo's share count is {1 - shares_now:.0%} lower than in the last accounts")
    for date, ratio in splits:
        if (price_date - date).days <= SPLIT_DAYS and shares_now < (1 + ratio) / 2:
            hide.append(f"Yahoo's share count doesn't include the share split on {date.day} {date:%B %Y} yet")
    # Yahoo's own profit per share is sometimes the wrong one (Varun Beverages and BEML, on
    # Screener), so ours only gets a warning if last year's accounts don't back it up either.
    ours, yahoos = inputs["eps"], raw["yahoo_eps"]
    if ours and yahoos:
        reported = compute.last_four_quarters(raw["quarters"], "net_income")
        full_year = last_year["net_income"] / last_year["shares"]
        if all(far_apart(a, b, EPS_FAR_OFF) for a, b in [
            (ours, yahoos), (ours, full_year), ((reported or 0) / raw["shares"], yahoos),
        ]):
            mark.append(
                f"Profit per share is unclear: we get Rs {ours:.1f} over the last four quarters, "
                f"and Yahoo gives Rs {yahoos:.1f}."
            )

    # --- Is it still the same company as in the accounts?
    newest = raw["latest_equity"]
    if newest and newest["date"] > latest["period_end"] and last_year["total_equity"] > 0:
        change = newest["value"] / last_year["total_equity"]
        if change < SHRUNK:
            hide.append("part of it was split off since its last full-year accounts")
        elif change > GREW:
            mark.append(
                f"Its equity is up {change - 1:.0%} since the last year-end, through new shares or a "
                "merger, so last year's ratios describe a smaller company"
                + (" and P/B looks too high." if kind == "company" else ".")
            )
    fall = biggest_fall(days)
    if fall and fall[0] > CRASH:
        mark.append(
            f"The price fell {fall[0]:.0%} in one day on {fall[1].day} {fall[1]:%B %Y}. That is "
            "usually part of the company being split off, or a share split, not a crash, so older "
            "prices aren't comparable."
        )

    if hide:
        return HIDDEN, [f"{reason[0].upper()}{reason[1:]}." for reason in hide]
    return (MARKED, mark) if mark else (OK, [])
