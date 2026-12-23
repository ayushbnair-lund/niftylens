"use client"; // explains each part when you point at it

import { ArrowDown, ArrowRight, Bot, Cog, Database, FileText, LineChart, MessageCircleQuestion, NotebookText, ShieldCheck, Wrench, type LucideIcon } from "lucide-react";
import { Fragment, useState } from "react";

// How the project fits together. Point at a part, tab to it or tap it, and the text
// underneath explains it.

type Part = { id: string; name: string; short: string; icon: LucideIcon; more: string };

const UPDATE: Part[] = [
  { id: "yahoo", name: "Yahoo Finance", short: "Accounts and prices", icon: LineChart, more: "Four years of accounts and two years of daily prices, fetched through the yfinance library. Yahoo often blocks requests from website servers, so this never happens while you wait." },
  { id: "documents", name: "Company PDFs", short: "Calls and annual reports", icon: FileText, more: "The last four earnings calls and the latest annual report of the largest companies, in the versions filed with the exchange or put on its website. Each page is stored with its number, so a note can point to it." },
  { id: "pipeline", name: "Python pipeline", short: "Does all the maths", icon: Cog, more: "Works out every ratio, peer comparison, fair value and DCF. It also checks that each company's figures make sense, and leaves out the ones that don't. If too many companies are missing on a day, it saves nothing and the site keeps the last good data." },
  { id: "database", name: "Database", short: "Every figure, dated", icon: Database, more: "A Postgres database that holds each figure with its source and date. This is the only place the two halves meet: the pipeline writes to it, and the agent's tools read from it." },
];
const QUESTION: Part[] = [
  { id: "question", name: "Your question", short: "In plain English", icon: MessageCircleQuestion, more: "You ask about a company. If it isn't covered yet, you are told so straight away, with similar ones to try. The question goes to the AI model with a set of rules, listed further down this page. A follow-up also carries the earlier answers." },
  { id: "agent", name: "AI agent", short: "Plans and reads", icon: Bot, more: "Google's Gemini model decides what to look up, reads what comes back, and looks up more if it needs to, for up to 8 rounds. It never does maths and never uses a number from memory." },
  { id: "tools", name: "9 tools", short: "Read the database", icon: Wrench, more: "Small pieces of code the agent can call, such as compare_peers and search_documents. They hand over finished text like \"37.1%\", so there is nothing for the AI to calculate. It can't reach anything else." },
  { id: "check", name: "Safety check", short: "Every number, every page", icon: ShieldCheck, more: "Code compares every number and cited page in the note with what the tools returned. If one doesn't match, the AI rewrites the note once, then a backup model tries, then you see an error instead of an unsourced number." },
  { id: "note", name: "Your note", short: "With sources", icon: NotebookText, more: "A note of under 350 words: summary, key numbers, analysis, risks, and what would change the view. Each number carries a source you can open." },
];
const ALL = [...UPDATE, ...QUESTION];

export function Architecture() {
  const [picked, setPicked] = useState("database");
  const part = ALL.find((other) => other.id === picked)!;
  const meet = ["database", "tools"].includes(picked); // light both halves of the meeting point

  function lane(title: string, parts: Part[]) {
    return (
      <div>
        <h3 className="text-sm text-muted">{title}</h3>
        <ol className="mt-3 flex flex-col gap-1.5 lg:flex-row lg:items-stretch">
          {parts.map(({ id, name, short, icon: Icon }, index) => (
            <Fragment key={id}>
              {index > 0 && (
                <li aria-hidden="true" className="flex items-center justify-center text-faint">
                  {/* Yahoo and the PDFs feed the pipeline side by side, so a plus joins them. */}
                  {id === "documents" ? "+" : <><ArrowDown className="size-4 lg:hidden" /><ArrowRight className="hidden size-4 lg:block" /></>}
                </li>
              )}
              <li className="lg:min-w-0 lg:flex-1">
                <button
                  type="button"
                  aria-pressed={picked === id}
                  onPointerEnter={(event) => event.pointerType === "mouse" && setPicked(id)}
                  onFocus={() => setPicked(id)}
                  onClick={() => setPicked(id)}
                  className={`flex h-full w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors lg:flex-col lg:items-start lg:gap-2 ${
                    picked === id ? "border-accent bg-surface-2" : meet && ["database", "tools"].includes(id) ? "border-accent bg-background" : "border-line-strong bg-background hover:border-faint"
                  }`}
                >
                  <Icon aria-hidden="true" strokeWidth={1.75} className={`size-5 shrink-0 ${picked === id ? "text-accent" : "text-muted"}`} />
                  <span>
                    <span className="block font-medium leading-5">{name}</span>
                    <span className="block text-[13px] leading-5 text-muted">{short}</span>
                  </span>
                </button>
              </li>
            </Fragment>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-raise p-5 sm:p-6">
      <div className="space-y-7">
        {lane("Prices every weekday, accounts every weekend", UPDATE)}
        {lane("When you ask a question", QUESTION)}
      </div>
      <div aria-live="polite" className="mt-6 min-h-32 border-t border-line pt-5 sm:min-h-24">
        <h4 className="font-semibold">{part.name}</h4>
        <p className="mt-1 max-w-[72ch] text-pretty leading-7 text-muted">{part.more}</p>
      </div>
    </div>
  );
}
