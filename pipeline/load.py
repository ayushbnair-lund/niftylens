"""Step 3 of the pipeline: save the results in the Postgres database (Neon).

The database address is a secret called DATABASE_URL. It comes from the
environment (on GitHub) or from .env.local (on your Mac), never from the code. Running the pipeline twice updates rows instead of duplicating
them.
"""

import os
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

ENV_FILE = Path(__file__).parent.parent / ".env.local"

# The tables from CLAUDE.md. The website fills agent_runs and the account tables.
CREATE_TABLES = """
create table if not exists companies (
    ticker text primary key,
    name text not null,
    sector text,
    industry text,
    peer_group text[] not null,         -- empty for companies used only as peers
    notes text[] not null               -- warnings the agent should mention
);
create table if not exists snapshots (
    ticker text references companies,
    as_of date,
    price double precision,
    market_cap_cr double precision,
    pe double precision,
    pb double precision,
    ev_ebitda double precision,
    dividend_yield double precision,
    high_52w double precision,
    low_52w double precision,
    primary key (ticker, as_of)
);
create table if not exists financials (
    ticker text references companies,
    fiscal_year int,
    revenue_cr double precision,
    ebitda_cr double precision,
    ebit_cr double precision,
    net_income_cr double precision,
    total_assets_cr double precision,
    current_liabilities_cr double precision,
    total_equity_cr double precision,
    total_debt_cr double precision,
    cash_cr double precision,
    cfo_cr double precision,
    capex_cr double precision,
    fcf_cr double precision,
    shares_cr double precision,
    source text,
    fetched_at timestamptz,
    primary key (ticker, fiscal_year)
);
create table if not exists ratios (
    ticker text references companies,
    fiscal_year int,
    ebitda_margin double precision,
    net_margin double precision,
    roe double precision,
    roce double precision,
    debt_to_equity double precision,
    revenue_growth double precision,
    pat_growth double precision,
    fcf_margin double precision,
    asset_turnover double precision,
    primary key (ticker, fiscal_year)
);
create table if not exists valuation (
    ticker text references companies,
    as_of date,
    peer_median_pe double precision,
    peer_p25_pe double precision,
    peer_p75_pe double precision,
    peer_median_ev_ebitda double precision,
    fair_value_low double precision,
    fair_value_mid double precision,
    fair_value_high double precision,
    method_note text,
    primary key (ticker, as_of)
);
create table if not exists price_history (
    ticker text references companies,
    date date,
    close double precision,
    primary key (ticker, date)
);

-- Added in version 2: banks and NBFCs, and the DCF.
alter table companies add column if not exists kind text not null default 'company';
alter table financials
    add column if not exists nii_cr double precision,
    add column if not exists interest_income_cr double precision,
    add column if not exists loans_cr double precision;
alter table ratios
    add column if not exists nim double precision,
    add column if not exists roa double precision,
    add column if not exists equity_to_assets double precision,
    add column if not exists nii_growth double precision,
    add column if not exists loan_growth double precision;
alter table valuation add column if not exists peer_median_pb double precision;
create table if not exists dcf (
    ticker text references companies,
    as_of date,
    beta double precision,
    cost_of_equity double precision,
    discount_rate double precision,
    base_profit_cr double precision,    -- operating profit after tax
    return_on_capital double precision,
    first_growth double precision,
    terminal_growth double precision,
    debt_cr double precision,
    shares_cr double precision,
    value_low double precision,
    value_mid double precision,
    value_high double precision,
    growth_in_price double precision,   -- the growth that would justify today's price
    years jsonb,                        -- the 10-year forecast
    grid jsonb,                         -- values for other discount and growth rates
    method_note text,
    primary key (ticker, as_of)
);

-- What companies say: earnings calls and annual reports, in short pieces.
create table if not exists documents (
    id bigint generated always as identity primary key,
    ticker text not null references companies,
    kind text not null,                 -- 'concall' or 'annual_report'
    title text not null,
    doc_date date not null,
    url text not null,
    pages int not null,
    fetched_at timestamptz not null default now(),
    unique (ticker, url)
);
create table if not exists document_pieces (
    id bigint generated always as identity primary key,
    document_id bigint not null references documents on delete cascade,
    page int not null,
    text text not null
);
create index if not exists document_pieces_document on document_pieces (document_id);

create table if not exists pipeline_runs (
    id bigint generated always as identity primary key,
    started_at timestamptz,
    finished_at timestamptz,
    status text,
    tickers_ok int,
    tickers_failed int,
    notes text
);
create table if not exists agent_runs (
    id bigint generated always as identity primary key,
    ticker text,
    question text,
    steps jsonb,
    answer text,                        -- empty while the agent is working
    tokens_in int,
    tokens_out int,
    latency_ms int,
    ip_hash text,                       -- scrambled, never the real address
    is_example boolean not null default false,
    created_at timestamptz not null default now()
);
create index if not exists agent_runs_by_visitor on agent_runs (ip_hash, created_at);

-- Accounts. The Better Auth library decides these columns. We store no real email,
-- address or browser details, and passwords are scrambled (see lib/auth.ts).
create table if not exists users (
    "id" text primary key, "name" text not null, "email" text not null unique,
    "emailVerified" boolean not null, "image" text,
    "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(),
    "username" text unique, "displayUsername" text
);
create table if not exists sessions (
    "id" text primary key, "expiresAt" timestamptz not null, "token" text not null unique,
    "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null,
    "ipAddress" text, "userAgent" text,
    "userId" text not null references users on delete cascade
);
create index if not exists sessions_user on sessions ("userId");
create table if not exists accounts (
    "id" text primary key, "accountId" text not null, "providerId" text not null,
    "userId" text not null references users on delete cascade,
    "accessToken" text, "refreshToken" text, "idToken" text,
    "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
    "scope" text, "password" text,
    "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null
);
create index if not exists accounts_user on accounts ("userId");
create table if not exists verifications (
    "id" text primary key, "identifier" text not null, "value" text not null,
    "expiresAt" timestamptz not null,
    "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create table if not exists sign_in_attempts (
    visitor text primary key,           -- scrambled, never the real address
    tries int not null,
    resets_at timestamptz not null
);
create table if not exists saved_notes (
    user_id text references users on delete cascade,
    run_id bigint references agent_runs on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, run_id)
);
"""

# Which columns identify a row. The same key means "update", not "add".
KEYS = {
    "companies": ["ticker"],
    "snapshots": ["ticker", "as_of"],
    "financials": ["ticker", "fiscal_year"],
    "ratios": ["ticker", "fiscal_year"],
    "valuation": ["ticker", "as_of"],
    "price_history": ["ticker", "date"],
    "dcf": ["ticker", "as_of"],
}


JSON_COLUMNS = {"years", "grid"}  # the DCF forecast and grid


# Sign-ins and attempt counts that have run out. Nothing needs them any more.
CLEAN_UP = """
delete from sign_in_attempts where resets_at < now();
delete from sessions where "expiresAt" < now();
"""


def read_env_file(path, name):
    """Finds NAME=value in a .env file, or None if it isn't there."""
    if path.exists():
        for line in path.read_text().splitlines():
            key, _, value = line.partition("=")
            if key.strip() == name:
                return value.strip().strip("\"'")
    return None


def database_url():
    url = os.environ.get("DATABASE_URL") or read_env_file(ENV_FILE, "DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is not set, so there is nowhere to save.")
    return url


def upsert(cursor, table, rows):
    """Adds new rows and updates ones that already exist."""
    if not rows:
        return
    # Table and column names come from our own code, never from outside.
    # Banks and companies fill different columns, so collect them all.
    columns = list(dict.fromkeys(column for row in rows for column in row))
    rows = [
        {c: Jsonb(row[c]) if isinstance(row.get(c), list) and c in JSON_COLUMNS else row.get(c) for c in columns}
        for row in rows
    ]
    updates = [f"{c} = excluded.{c}" for c in columns if c not in KEYS[table]]
    cursor.executemany(
        f"insert into {table} ({', '.join(columns)}) "
        f"values ({', '.join(f'%({c})s' for c in columns)}) "
        f"on conflict ({', '.join(KEYS[table])}) do update set {', '.join(updates)}",
        rows,
    )


def save(tables, run):
    """Saves everything in one go. If any part fails, nothing is changed."""
    # prepare_threshold=None: Neon can share one connection between programs, and
    # queries remembered from an earlier run would then clash.
    with psycopg.connect(database_url(), prepare_threshold=None) as connection:
        with connection.cursor() as cursor:
            cursor.execute(CREATE_TABLES)
            cursor.execute(CLEAN_UP)
            for table in KEYS:  # companies first: the others refer to it
                upsert(cursor, table, tables[table])
            cursor.execute(
                "insert into pipeline_runs "
                "(started_at, finished_at, status, tickers_ok, tickers_failed, notes) "
                "values (%(started_at)s, %(finished_at)s, %(status)s, "
                "%(tickers_ok)s, %(tickers_failed)s, %(notes)s)",
                run,
            )
