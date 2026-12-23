import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import evalResults from "@/data/eval_results.json";
import { SideNav } from "@/components/SideNav";
import { getDataStatus } from "@/lib/companies";

// "How it works" page ("/methodology"). The formulas here describe
// pipeline/compute.py and pipeline/dcf.py. If you change one, change the other.

export const metadata: Metadata = { title: "Methodology | NiftyLens" };

// The two halves of the diagram. They only meet at the database.
const UPDATE_STEPS = [
  ["Sources", "Yahoo Finance for accounts and prices, company PDFs for calls and reports"],
  ["Python pipeline", "Calculates every ratio, fair value and DCF"],
  ["Database", "Stores each figure with its source and date"],
];

const QUESTION_STEPS = [
  ["AI agent", "Decides what to look up"],
  ["9 tools", "Read the database. The AI can't reach anything else"],
  ["AI agent", "Writes a note from what came back"],
  ["Safety check", "Compares every number and cited page with the tool results"],
];

const MEETING_POINT = new Set(["Database", "9 tools"]); // outlined in orange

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
  ["Beta", "2 years of weekly moves against the Nifty 50, pulled a third of the way to 1"],
  ["Cost of debt", "Bond yield + 1 point, less tax at 25.17%. The 1 point is our assumption"],
];

const MULTIPLES = [
  ["P/E", "Price ÷ earnings per share of the last four quarters"],
  ["EV/EBITDA", "(Market cap + debt − cash) ÷ EBITDA of the last full year"],
  ["P/B", "Market cap ÷ equity at the last year-end, or in the newest quarter for banks and NBFCs"],
];

// Our figures against Screener's, over FY2023 to FY2026. Checked by hand.
const ACCURACY = [
  ["Titan", "Exact", "Exact in 3 years, 0.7% lower in FY2023"],
  ["TCS", "Exact", "0.4% to 0.5% lower"],
  ["Asian Paints", "0.1% to 0.3% lower", "1.2% to 2.1% lower"],
];

const LIMITATIONS = [
  "All data comes from Yahoo Finance, which can have gaps or mistakes. Known problems appear as notes on the company's page.",
  "Prices are updated once a day after the market closes on weekdays, not live.",
  "The agent has no news. For reasons it relies on what the company itself said, which may be one-sided. A few companies block automatic downloads, so some of their documents are missing.",
  "Fair value only compares a company with its peers. If the whole group is expensive, the fair value will be high too.",
  "Peer groups are chosen by hand, and a different choice would give a different fair value.",
  "A DCF is only as good as its assumptions. The same simple rules are used for every company.",
  "The number check proves that a figure came from the data. It can't prove that the sentence around it is right, or that a document says exactly what the note claims.",
  "The AI runs on a free service with daily limits, so it is sometimes slow or unavailable.",
];

const SECTIONS = [
  "How it works",
  "Data",
  "Ratios",
  "Banks and NBFCs",
  "Multiples",
  "Fair value",
  "Discounted cash flow (DCF)",
  "Company documents",
  "Accuracy",
  "Accounts and privacy",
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
      <div className="mt-4 max-w-[72ch] space-y-4 leading-7">{children}</div>
    </section>
  );
}

// Boxes joined by arrows: side by side on a computer, stacked on a phone.
function Flow({ title, steps }: { title: string; steps: string[][] }) {
  return (
    <div className="p-5">
      <h3 className="font-mono text-xs text-muted">{title}</h3>
      <ol className="mt-3 flex flex-col sm:flex-row">
        {steps.map(([name, detail], i) => (
          <li key={i} className="flex flex-col sm:contents">
            {i > 0 && (
              <span aria-hidden="true" className="self-center px-2 font-mono text-muted">
                <span className="sm:hidden">↓</span>
                <span className="hidden sm:inline">→</span>
              </span>
            )}
            <div
              className={`border bg-background px-4 py-3 sm:flex-1 ${MEETING_POINT.has(name) ? "border-accent" : "border-line"}`}
            >
              <p className="font-semibold">{name}</p>
              <p className="text-sm leading-5 text-muted">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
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

// When the data was last updated, read from the database on each visit.
async function DataStatus() {
  await connection();
  const status = await getDataStatus();
  return (
    <p>
      Right now you can research {status.companies} companies, with prices as of {status.date}.
    </p>
  );
}

export default function MethodologyPage() {
  const passed = evalResults.results.filter((result) => result.passed).length;

  return (
    <div className="gap-x-16 lg:grid lg:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="min-w-0">
        <h1 className="text-4xl font-semibold tracking-tight">Methodology</h1>
        <p className="mb-12 mt-3 max-w-[65ch] text-muted">
          The AI never does maths and never recalls a number from memory. Python calculates every figure in
          advance. The AI only chooses what to look up, and explains it.
        </p>

        <Section title="How it works">
          <div className="divide-y divide-line border border-line bg-surface">
            <Flow title="Every weekday evening" steps={UPDATE_STEPS} />
            <Flow title="When you ask a question" steps={QUESTION_STEPS} />
          </div>
          <p>
            The two halves meet only at the database, outlined in orange. Nothing is fetched while you wait,
            so every figure in a note can be traced to a saved row with a date.
          </p>
          <p>
            If a number in the note isn&apos;t in the tool results, the AI has to rewrite the note. If that
            doesn&apos;t fix it, a backup AI model tries. If that fails too, you see an error instead of a
            number with no source.
          </p>
        </Section>

        <Section title="Data">
          <p>
            Accounts and prices come from Yahoo Finance, through the yfinance library. The list covers 46 of
            the Nifty 50, plus 77 other companies used only as peers. The two insurers are left out because
            they are valued on a figure Yahoo doesn&apos;t have. Jio Financial and HDFC Bank are left out
            because Yahoo&apos;s accounts for them are wrong or don&apos;t match the Indian ones.
          </p>
          <Suspense>
            <DataStatus />
          </Suspense>
          <p>
            A company is dropped if its latest year is incomplete or it has fewer than 3 complete years. If
            more than 3 of the 123 companies are missing on a day, nothing is updated, because missing peers
            would distort the comparisons.
          </p>
        </Section>

        <Section title="Ratios">
          <Definitions rows={RATIOS} />
          <p>
            Equity and net income both leave out minority interest, the part of subsidiaries that belongs to
            other owners. A ratio is shown as not available when it would be meaningless, such as growth from
            a loss.
          </p>
        </Section>

        <Section title="Banks and NBFCs">
          <p>
            Lending is their business, so EBITDA, ROCE, debt to equity and free cash flow say little about
            them. They get these measures instead, along with ROE:
          </p>
          <Definitions rows={LENDER_RATIOS} />
          <p>
            Banks quote net interest margin on interest-earning assets only, so their own figure is higher
            than this one. Yahoo has no bad loans (NPAs) or capital ratios. The agent looks for those in the
            bank&apos;s own documents.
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
          <ol className="list-decimal space-y-1 pl-5">
            <li>Take the P/E of each peer, and multiply by the company&apos;s earnings per share.</li>
            <li>
              Take the EV/EBITDA of each peer, multiply by the company&apos;s EBITDA, subtract net debt and
              divide by the number of shares.
            </li>
            <li>Average the two methods. If only one gives a usable value, use that one.</li>
            <li>For banks and NBFCs, the second method uses P/B and book value per share instead.</li>
          </ol>
          <p>
            The low, middle and high values use the peers&apos; 25th percentile, median and 75th percentile.
            At least 3 peers are needed. IndiGo, Tata Motors Passenger Vehicles and Bajaj Finserv have no fair
            value, because no listed Indian company with usable data is a fair comparison.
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
            more than these simple rules allow, such as faster growth for longer. There is no DCF for lenders,
            companies that own a lender, and a few others where it would mislead. Each page gives the reason.
          </p>
        </Section>

        <Section title="Company documents">
          <p>
            The agent can search each company&apos;s last four earnings calls and its latest annual report, in
            the versions filed with the exchange or put on its website. It must name the document and page,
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
            Equity, assets, income and net income for the latest two years were also compared for all 45
            companies you can research. Equity matched within 1% for every one. Net income differs more, for
            the reason below, and by about half for companies such as Grasim and Bajaj Finserv that share
            their profit with other owners.
          </p>
          <p>
            Net income is lower because Screener&apos;s figure includes minority interest and ours
            doesn&apos;t. Earnings per share, which leaves it out on both sides, matched within 0.3% in every
            year. Yahoo has no total revenue for Asian Paints, so its slightly lower operating revenue is
            used.
          </p>
          <p>
            The agent&apos;s answers are tested separately. It passed {passed} of {evalResults.results.length}{" "}
            test questions in the latest run.{" "}
            <Link href="/evals" className="text-accent underline underline-offset-4">
              See every question and answer
            </Link>
            . The same questions were used to improve the agent, so expect it to do a little worse on new
            ones.
          </p>
        </Section>

        <Section title="Accounts and privacy">
          <p>
            An account is optional and keeps your notes. It needs only a username and a password, which is
            stored scrambled. There is no email address, so a forgotten password can&apos;t be reset. Your IP
            address and browser are not stored with it. Deleting the account removes it and its list of notes
            straight away. The questions themselves stay, with no name attached.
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
