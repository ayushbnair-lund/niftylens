"""Reads what companies say: earnings call transcripts and annual reports.

Finds the links on each company's public Screener page, downloads the PDFs that
companies filed with the stock exchange, pulls out the text and stores it in
short pieces with page numbers, so the agent can quote them.

    python pipeline/documents.py --only TITAN     reads one company, prints a sample
    python pipeline/documents.py --save           reads all, saves to the database

PDFs already saved are skipped, so running it again only fetches new ones.
"""

import argparse
import html
import io
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime

import psycopg
import pypdf

import load
from universe import COMPANIES

CALLS = 4  # the newest four quarters
PIECE = 1400  # characters: about a third of a page
PAUSE = 6  # seconds between Screener pages, to be polite
BIGGEST_PDF = 60 * 1024 * 1024
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; research-script/1.0)"}


# --- Finding the links ----------------------------------------------------------


def download(url, tries=3):
    if not url.startswith("https://"):  # never a file on this computer, for example
        raise ValueError("not a web address")
    for number in range(1, tries + 1):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=90) as page:
                body = page.read(BIGGEST_PDF + 1)
            if len(body) > BIGGEST_PDF:
                raise ValueError("file is too big")
            return body
        except urllib.error.HTTPError as error:
            if error.code != 429 or number == tries:
                raise
            time.sleep(int(error.headers.get("Retry-After") or 60))  # asked to slow down, so we do


def pdf_address(link):
    """Some companies link to a viewer page, with the real file named in ?pdf=..."""
    link = html.unescape(link)
    inner = urllib.parse.parse_qs(urllib.parse.urlsplit(link).query).get("pdf")
    return urllib.parse.urljoin(link, inner[0]) if inner else link


def find_links(page):
    """The documents listed on a Screener company page, newest first."""
    found = []
    for item in re.findall(r"<li class=\"flex.*?</li>", page.partition("Concalls</h3>")[2], re.S):
        month = re.search(r"nowrap\"[^>]*>\s*([A-Z][a-z]{2} \d{4})", item)
        link = re.search(r'href="([^"]+)"[^>]*title="Raw Transcript"', item)
        if month and link:
            day = datetime.strptime(month[1], "%b %Y").date()
            found.append({"kind": "concall", "title": f"Earnings call, {day:%B %Y}", "doc_date": day,
                          "url": pdf_address(link[1])})
    found = sorted(found, key=lambda d: d["doc_date"], reverse=True)[:CALLS]

    reports = page.partition("Annual reports</h3>")[2].partition("</ul>")[0]
    links = re.findall(r'<a href="([^"]+)"[^>]*>\s*(?:Annual Report|Financial Year) (\d{4})', reports)
    if links:
        url, year = max(links, key=lambda link: int(link[1]))
        found.append({"kind": "annual_report", "title": f"Annual report FY{year}",
                      "doc_date": date(int(year), 3, 31), "url": pdf_address(url)})
    return found


# --- Reading a PDF ----------------------------------------------------------------


def tidy_pages(pages):
    """Drops lines repeated on most pages (headers and footers) and joins up spaces."""
    lines = [[re.sub(r"\s+", " ", line).strip() for line in page.splitlines()] for page in pages]
    seen = Counter(line for page in lines for line in set(page))
    repeated = {line for line, count in seen.items() if len(pages) > 4 and count > len(pages) / 2}
    page_number = re.compile(r"(Page )?\d+( of \d+)?")
    return [
        "\n".join(line for line in page if line and line not in repeated and not page_number.fullmatch(line))
        for page in lines
    ]


def is_prose(text):
    """False for tables and nearly empty pages. The accounts come from Yahoo instead."""
    return len(text) > 300 and sum(c.isdigit() for c in text) / len(text) < 0.08


def before_the_accounts(pages):
    """An annual report up to the auditor's report. After that it is mostly tables."""
    for i, page in enumerate(pages):
        if i > len(pages) * 0.2 and re.search(r"independent auditor.{0,3}s.{0,3}report", page[:300], re.I):
            return pages[:i]
    return pages


SPEAKER = re.compile(r"^([A-Z][A-Za-z.'’ -]{2,40}):", re.M)


def cut_into_pieces(pages, is_call):
    """Pieces of about a third of a page. On calls, each piece says who is speaking."""
    pieces, speaker = [], None
    for number, page in enumerate(pages, start=1):
        if not is_prose(page):
            continue
        part, parts = "", []
        for line in page.split("\n"):
            if part and len(part) + len(line) > PIECE:
                parts.append(part)
                part = ""
            part += line + "\n"
        if parts and len(part) < PIECE / 4:
            parts[-1] += part  # too short to stand alone
        else:
            parts.append(part)
        for text in parts:
            text = text.strip()
            if is_call and speaker and not SPEAKER.match(text):
                body = f"[{speaker} continues] {text}"
            else:
                body = text
            if is_call and SPEAKER.findall(text):
                speaker = SPEAKER.findall(text)[-1]
            pieces.append({"page": number, "text": body.replace("\x00", "")})
    return pieces


def page_text(page):
    """The text of one page, or nothing if the reader can't cope with that page."""
    try:
        return page.extract_text() or ""
    except Exception:
        return ""


def read_pdf(document):
    reader = pypdf.PdfReader(io.BytesIO(download(document["url"])))
    is_call = document["kind"] == "concall"
    pages = tidy_pages([page_text(page) for page in reader.pages])
    if not is_call:
        pages = before_the_accounts(pages)
    pieces = cut_into_pieces(pages, is_call)
    if not pieces:
        raise ValueError("no readable text (probably a scan)")
    return {**document, "pages": len(reader.pages), "pieces": pieces}


# --- Saving -----------------------------------------------------------------------


def save_document(db, ticker, document):
    with db.transaction():
        (document_id,) = db.execute(
            """insert into documents (ticker, kind, title, doc_date, url, pages)
               values (%s, %s, %s, %s, %s, %s) returning id""",
            [ticker, document["kind"], document["title"], document["doc_date"], document["url"], document["pages"]],
        ).fetchone()
        with db.cursor() as cursor:
            cursor.executemany(
                "insert into document_pieces (document_id, page, text) values (%s, %s, %s)",
                [[document_id, piece["page"], piece["text"]] for piece in document["pieces"]],
            )


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--save", action="store_true", help="save to the database")
    parser.add_argument("--only", nargs="+", metavar="TICKER", help="just these companies")
    options = parser.parse_args()
    tickers = [f"{t}.NS" for t in options.only] if options.only else list(COMPANIES)

    db = psycopg.connect(load.database_url(), prepare_threshold=None, autocommit=True) if options.save else None
    known = set()
    if db:
        db.execute(load.CREATE_TABLES)
        known = {tuple(row) for row in db.execute("select ticker, url from documents")}
        saved_companies = {row[0] for row in db.execute("select ticker from companies")}
        tickers = [t for t in tickers if t in saved_companies]  # leaves out dropped ones

    failures = []

    def read(job):
        ticker, document = job
        try:
            return ticker, read_pdf(document), None
        except Exception as error:  # one bad PDF must not stop the rest
            return ticker, document, str(error) or type(error).__name__

    with ThreadPoolExecutor(3) as pool:
        for i, ticker in enumerate(tickers):
            if i:
                time.sleep(PAUSE)
            symbol = urllib.parse.quote(ticker.removesuffix(".NS"))
            try:
                page = download(f"https://www.screener.in/company/{symbol}/consolidated/").decode()
            except Exception as error:
                failures.append(f"{ticker}: page not read ({error})")
                continue
            links = find_links(page)
            if not links:
                failures.append(f"{ticker}: no documents listed")
                continue
            new = [(ticker, link) for link in links if (ticker, link["url"]) not in known]
            saved = 0
            for _, document, problem in pool.map(read, new):
                if problem:
                    failures.append(f"{ticker}: {document['title']}: {problem}")
                    continue
                saved += 1
                if db:
                    save_document(db, ticker, document)
                else:
                    print(f"\n{document['title']}: {len(document['pieces'])} pieces")
                    print(document["pieces"][len(document["pieces"]) // 2]["text"][:500])
            if db and saved:  # keep only what is on the current list
                db.execute("delete from documents where ticker = %s and url <> all(%s)",
                           [ticker, [link["url"] for link in links]])
            print(f"{ticker}: {len(links)} listed, {saved} new", flush=True)

    print(f"\nFinished. {len(failures)} problems.")
    for line in failures:
        print("-", line)
    if db:
        db.close()
    if len(failures) > len(tickers):
        sys.exit("Too many problems.")


if __name__ == "__main__":
    main()
