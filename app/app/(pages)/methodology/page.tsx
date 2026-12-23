import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Architecture } from "@/components/methodology/Architecture";
import { SideNav } from "@/components/methodology/SideNav";
import { getPriceDate } from "@/lib/data/companies";
import { passed, results } from "@/lib/data/evals";

// "How it works" page ("/app/methodology"). The formulas here describe
// pipeline/compute.py and pipeline/dcf.py. If you change one, change the other.

export const metadata: Metadata = {
  title: "Methodology",
  description: "How NiftyLens works: where the data comes from, every formula, the rules the AI follows, and the limits.",
};

const RATIOS = [
  ["EBITDA", "EBIT + depreciation. Includes other income"],
  ["EBITDA margin", "EBITDA ÷ revenue"],
  ["Net margin", "Net income ÷ revenue"],
  ["ROE", "Net income ÷ average equity of this year and last year"],
  ["ROCE", "EBIT ÷ (total assets − current liabilities)"],
  ["Debt to equity", "Total debt ÷ equity"],
  ["Free cash flow", "Operating cash flow − capex"],
  ["Free cash flow margin", "Free cash flow ÷ revenue"],
  ["Growth", "This year ÷ last year − 1"],
  ["Asset turnover", "Revenue ÷ average assets of this year and last year"],
];

const LENDER_RATIOS = [
  ["Net interest income", "Interest earned − interest paid"],
  ["Net interest margin", "Net interest income ÷ average total assets"],
  ["ROA", "Net income ÷ average total assets"],
  ["Equity to assets", "Equity ÷ total assets"],
  ["Loan growth", "This year's loans ÷ last year's − 1"],
];

const NBFC_RATIOS = [
  ["Total income growth", "This year's total income ÷ last year's − 1"],
  ["Net margin", "Net income ÷ total income"],
  ["Debt to equity", "Total debt ÷ equity"],
];

const INSURER_RATIOS = [
  ["Total income", "Premiums + what its investments earned"],
  ["Net margin", "Net income ÷ total income"],
  ["Claims to income", "Claims and benefits paid or set aside ÷ total income"],
  ["Equity to assets", "Equity ÷ total assets"],
];

// The rules in pipeline/quality.py.
const LEFT_OUT = [
  "fewer than 3 complete years of accounts, or a latest year with gaps",
  "accounts more than 18 months old, or no share price for a week",
  "a balance sheet that doesn't add up, or an operating profit larger than sales",
  "a share count that doesn't fit the accounts, such as after a share split Yahoo hasn't counted yet",
  "less than a full year of results since it listed, or since part of it was split off",
];
const WARNED = [
  "accounts or quarterly results that are late",
  "profit per share that differs a lot from Yahoo's own figure",
  "equity that jumped after the last year-end, through new shares or a merger",
  "a one-day price fall of more than 45%, which usually means a demerger",
];

// The assumptions in pipeline/dcf.py.
const DCF_INPUTS = [
  [
    "Starting profit",
    "Operating profit of the last full year, after tax at 25.17% and without large one-off gains",
  ],
  ["Return on capital", "That profit ÷ (total assets − current liabilities)"],
  ["Growth, years 1 to 5", "The company's own past revenue growth, kept between 3% and 15%"],
  ["Growth, years 6 to 10", "Slides evenly down to 4.5%, and stays there for ever"],
  ["Cash flow", "Profit less what must be reinvested to grow: growth ÷ return on new investment"],
  ["Return on new investment", "The company's return on capital, or the discount rate if that is higher"],
  [
    "Risk-free rate",
    "5.33%: India's 10-year bond yield of 7.2% (16 December 2026), less 1.87% for the risk of India not paying",
  ],
  ["Equity risk premium", "7.08% for India, from Aswath Damodaran (5 January 2026)"],
  ["Beta", "2 years of weekly moves against India's main share index, pulled a third of the way to 1"],
  ["Cost of debt", "Bond yield + 1 point, less tax at 25.17%. The 1 point is our assumption"],
];

const MULTIPLES = [
  ["P/E", "Price ÷ earnings per share of the last four quarters"],
  ["EV/EBITDA", "(Market cap + debt − cash) ÷ EBITDA of the last full year"],
  ["P/B", "Market cap ÷ equity at the last year-end, or in the newest quarter for banks, NBFCs and insurers"],
];

// Our figures against Screener's, over FY2023 to FY2026. Checked by hand.
const ACCURACY = [
  ["Titan", "Exact", "Exact in 3 years, 0.7% lower in FY2023"],
  ["TCS", "Exact", "0.4% to 0.5% lower"],
  ["Asian Paints", "0.1% to 0.3% lower", "1.2% to 2.1% lower"],
];

// When each kind of data is refreshed. The times are in .github/workflows.
const SCHEDULE = [
  ["Prices and multiples", "Monday to Friday at about 6:47 pm India time, after the market closes"],
  ["Fair values and DCF", "In the same run, with the new prices"],
  ["Accounts, ratios, peer groups and data checks", "Saturday mornings"],
  ["Company documents", "Sunday mornings"],
  ["The DCF's bond yield and risk premium", "By hand, a few times a year"],
  ["Test questions", "By hand, after a change to the agent"],
];

// The rules the agent is given. See lib/agent/prompt.ts.
const RULES = [
  "Look up every number. Never use one from memory, and never estimate.",
  "Put a source and date after each claim with a number.",
  "Say so when data is missing or looks odd.",
  "Take reasons from the figures or the company's own documents, and name the page.",
  "Mark any other possible reason as not verified.",
  "Never say buy, sell or hold, and never give a price target or personal advice.",
  "Say plainly when a company isn't covered yet, and decline questions that aren't about companies.",
];

const LIMITATIONS = [
  "All data comes from Yahoo Finance, which can have gaps or mistakes. Known problems appear as notes on the company's page.",
  "Prices are updated once a day after the market closes on weekdays, not live.",
  "The agent has no news. For reasons it relies on what the company itself said, which may be one-sided. Only the largest companies have earnings calls and annual reports to search, and a few of those block automatic downloads.",
  "Fair value only compares a company with its peers. If the whole group is expensive, the fair value will be high too.",
  "A different choice of peers would give a different fair value. Peers picked by code can be less alike than ones picked by hand.",
  "A DCF is only as good as its assumptions. The same simple rules are used for every company.",
  "The number check proves that a figure came from the data. It can't prove that the sentence around it is right, or that a document says exactly what the note claims.",
  "The AI runs on a free service with daily limits, so it is sometimes slow or unavailable.",
];

const SECTIONS = [
  "How it works",
  "The agent's rules",
  "Data",
  "When it updates",
  "Ratios",
  "Banks, NBFCs and insurers",
  "Multiples",
  "Fair value",
  "Discounted cash flow (DCF)",
  "Company documents",
  "Accuracy",
  "Privacy",
  "Limitations",
];

// "Fair value" becomes "fair-value", for links to a section.
const anchor = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/-$/, "");

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section id={anchor(title)} className="mt-16 first:mt-0">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-4 max-w-[72ch] space-y-4 leading-7 has-[button]:max-w-none">{children}</div>
    </section>
  );
}

// A name on the left and what it means on the right.
function Definitions({ rows }: { rows: string[][] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="sr-only">
        <tr>
          <th scope="col">Measure</th>
          <th scope="col">How it is worked out</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, meaning]) => (
          <tr key={name} className="block border-b border-line py-2.5 align-baseline sm:table-row">
            <th scope="row" className="block pr-6 font-medium sm:table-cell sm:w-52 sm:py-2.5">
              {name}
            </th>
            <td className="block font-mono text-[13px] leading-6 text-muted sm:table-cell sm:py-2.5">
              {meaning}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 marker:text-faint">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

// When the data was last updated, read from the database on each visit.
async function DataStatus() {
  await connection();
  return <p>Prices are as of {await getPriceDate()}.</p>;
}

export default function MethodologyPage() {
  return (
    <div className="gap-x-16 xl:grid xl:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="min-w-0">
        <h1 className="text-3xl sm:text-4xl">Methodology</h1>
        <p className="mb-12 mt-3 max-w-[65ch] text-muted">
          The AI never does maths and never recalls a number from memory. Python calculates every figure in
          advance. The AI only chooses what to look up, and explains it.
        </p>

        <Section title="How it works">
          <div>
            <Architecture />
          </div>
        </Section>

        <Section title="The agent's rules">
          <ul className="list-disc space-y-1 pl-5 marker:text-faint">
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <p>
            The first two don&apos;t rely on the AI behaving itself. Code checks every number before a note counts as finished.
          </p>
        </Section>

        <Section title="Data">
          <p>
            Accounts and prices come from Yahoo Finance, through the yfinance library. It is free and mostly
            right, but not always, so code checks each company before you can research it.
          </p>
          <p>A company is left out, and search says it isn&apos;t covered yet, if it has:</p>
          <Bullets items={LEFT_OUT} />
          <p>It stays, with a warning on its page that the agent also reads, if it has:</p>
          <Bullets items={WARNED} />
          <Suspense>
            <DataStatus />
          </Suspense>
          <p>
            If too many companies are missing from a download, nothing is updated, because missing peers would
            distort the comparisons.
          </p>
        </Section>

        <Section title="When it updates">
          <Definitions rows={SCHEDULE} />
        </Section>

        <Section title="Ratios">
          <Definitions rows={RATIOS} />
          <p>
            Equity and net income both leave out minority interest, the part of subsidiaries that belongs to
            other owners. A ratio is shown as not available when it would be meaningless, such as growth from
            a loss.
          </p>
        </Section>

        <Section title="Banks, NBFCs and insurers">
          <p>
            Money is their raw material, so EBITDA, ROCE and free cash flow say little about them. Banks and
            NBFCs get these measures instead, along with ROE:
          </p>
          <Definitions rows={LENDER_RATIOS} />
          <p>NBFCs, which lend but take few or no deposits, also get:</p>
          <Definitions rows={NBFC_RATIOS} />
          <p>Insurers get these, along with ROA and ROE:</p>
          <Definitions rows={INSURER_RATIOS} />
          <p>
            Banks quote net interest margin on interest-earning assets only, so their own figure is higher
            than this one. Yahoo has no bad loans (NPAs) or capital ratios, so the agent looks for those in the
            bank&apos;s own documents, where it has them. It also has no embedded value, solvency or combined
            ratio, which are how insurers are usually judged, so read their valuations with extra care.
          </p>
        </Section>

        <Section title="Multiples">
          <Definitions rows={MULTIPLES} />
          <p>
            A large one-off gain, such as selling a business, can make a share look cheap. If profit or EBITDA
            is more than 25% above Yahoo&apos;s figure without one-off items, P/E or EV/EBITDA uses the figure
            without them, and the company&apos;s notes say so.
          </p>
        </Section>

        <Section title="Fair value">
          <p>Fair value is what a share would be worth if the market valued it like its peers.</p>
          <p>
            The largest companies have peers picked by hand. For the rest, code picks up to 8 peers in the
            same industry whose market cap is 0.3 to 3 times as large, closest in size first.
          </p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Take the P/E of each peer, and multiply by the company&apos;s earnings per share.</li>
            <li>
              Take the EV/EBITDA of each peer, multiply by the company&apos;s EBITDA, subtract net debt and
              divide by the number of shares.
            </li>
            <li>Average the two methods. If only one gives a usable value, use that one.</li>
            <li>For banks, NBFCs and insurers, the second method uses P/B and book value per share instead.</li>
          </ol>
          <p>
            The low, middle and high values use the peers&apos; 25th percentile, median and 75th percentile.
            At least 3 peers are needed. If fewer are close enough, the peer table is filled from the wider
            sector, but there is no fair value. A few companies, such as IndiGo, have none because no listed
            Indian company with usable data is a fair comparison.
          </p>
          <p>
            With peers picked by code, a fair value more than double the price, or less than half, comes with
            a warning. Past three times the price, or a third of it, it isn&apos;t shown, because that says
            more about the peers than about the share.
          </p>
        </Section>

        <Section title="Discounted cash flow (DCF)">
          <p>
            A DCF adds up the cash a company may make in future, worth less the further away it is. It
            doesn&apos;t depend on what peers cost, but it depends heavily on these assumptions:
          </p>
          <Definitions rows={DCF_INPUTS} />
          <p>
            The low and high values move the discount rate by 1 point and the growth after year 10 by half a
            point. The page also shows the growth that today&apos;s price would need, which is often the more
            useful number.
          </p>
          <p>
            Many values come out below the price. That can mean the price is high, or that the market expects
            more than these simple rules allow, such as faster growth for longer. There is no DCF for banks,
            NBFCs, insurers and companies that own one, or where the result would be under a tenth of the price. Each page gives the reason.
          </p>
        </Section>

        <Section title="Company documents">
          <p>
            For the largest companies, the agent can search the last four earnings calls and the latest annual
            report, in the versions filed with the exchange or put on their websites. For the rest it works from
            the figures, and says so. It must name the document and page,
            and code checks that the search really returned that page. The timeline links to it, so you can
            read it yourself.
          </p>
          <p>
            These documents are the company&apos;s own view. The agent has to write &quot;Management
            said&quot;, and may not present it as a checked fact.
          </p>
        </Section>

        <Section title="Accuracy">
          <p>
            On 23 December 2026, revenue and net income for three companies were compared with Screener, for
            FY2023 to FY2026.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-4 font-normal">Company</th>
                  <th className="py-2 pr-4 font-normal">Revenue</th>
                  <th className="py-2 font-normal">Net income</th>
                </tr>
              </thead>
              <tbody>
                {ACCURACY.map(([company, revenue, income]) => (
                  <tr key={company} className="border-b border-line align-top">
                    <td className="py-2 pr-4 font-semibold">{company}</td>
                    <td className="py-2 pr-4">{revenue}</td>
                    <td className="py-2">{income}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            The latest year was also compared for a random sample of smaller companies. Equity, total assets
            and market cap matched within 2% for every one. Revenue did too for 9 in 10. Most of the rest pay
            excise duty, such as alcohol and fuel companies: Yahoo counts it as revenue and Screener
            doesn&apos;t, so their pages carry a warning. Net income differs more, for the reason below, and by
            about half for companies such as Grasim and Bajaj Finserv that share their profit with other owners.
          </p>
          <p>
            Net income is lower because Screener&apos;s figure includes minority interest and ours
            doesn&apos;t. Earnings per share, which leaves it out on both sides, matched within 0.3% in every
            year. Yahoo has no total revenue for Asian Paints, so its slightly lower operating revenue is
            used.
          </p>
          <p>
            The agent&apos;s answers are tested separately. It passed {passed} of {results.length}{" "}
            test questions in the latest run.{" "}
            <Link href="/app/evals" className="text-accent underline underline-offset-4">
              See every question and answer
            </Link>
            . The same questions were used to improve the agent, so expect it to do a little worse on new
            ones.
          </p>
        </Section>

        <Section title="Privacy">
          <p>
            There is no sign-in. The questions people ask are saved with their answers, so the same question
            can be answered again for free. To count questions per day, the site keeps a scrambled code made
            from your IP address, never the address itself. Questions are sent to Google&apos;s Gemini, so
            please don&apos;t include personal information.
          </p>
        </Section>

        <Section title="Limitations">
          <ul className="list-disc space-y-1 pl-5">
            {LIMITATIONS.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </Section>
      </div>
      <SideNav sections={SECTIONS.map((title) => [`#${anchor(title)}`, title])} />
    </div>
  );
}
