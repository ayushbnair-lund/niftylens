// Tests for the market clock and for finding the company in a question. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { findCompany, guessName, otherCompany, readQuestion, suggest } from "./find-company.ts";
import { notCovered } from "../format.ts";
import { followUps } from "./followups.ts";
import { marketStatus } from "./market.ts";
import { noteSources } from "./sources.ts";

const at = (day, time) => marketStatus(new Date(`${day}T${time}:00+05:30`));

test("the market clock follows NSE hours, weekends and holidays", () => {
  assert.deepEqual(at("2026-12-23", "09:15"), { time: "09:15", open: true, label: "Market open" });
  assert.equal(at("2026-12-23", "09:14").open, false);
  assert.equal(at("2026-12-23", "15:30").open, false);
  assert.equal(at("2026-12-25", "11:00").label, "Market closed"); // Christmas
  assert.equal(at("2026-12-26", "11:00").open, false); // Saturday
  // No holiday list for 2027 yet, so it doesn't claim to know.
  assert.equal(at("2027-01-26", "11:00").label, "Trading hours");
});

const companies = [
  ["BAJFINANCE.NS", "Bajaj Finance"], ["BAJAJFINSV.NS", "Bajaj Finserv"], ["LT.NS", "Larsen & Toubro"],
  ["M&M.NS", "Mahindra & Mahindra"], ["KOTAKBANK.NS", "Kotak Mahindra Bank"], ["TECHM.NS", "Tech Mahindra"],
  ["TITAN.NS", "Titan Company"], ["TCS.NS", "Tata Consultancy Services"], ["TATASTEEL.NS", "Tata Steel"],
  ["SBIN.NS", "State Bank of India"], ["TRENT.NS", "Trent"], ["INDIGO.NS", "InterGlobe Aviation (IndiGo)"],
  ["DRREDDY.NS", "Dr. Reddy's Laboratories"], ["ITC.NS", "ITC"], ["BEL.NS", "Bharat Electronics"],
  ["IDEA.NS", "Vodafone Idea"], ["OIL.NS", "Oil India"], ["PAGEIND.NS", "Page Industries"], ["POLYCAB.NS", "Polycab India"],
  ["PERSISTENT.NS", "Persistent Systems"], ["GODREJIND.NS", "Godrej Industries"], ["GODREJCP.NS", "Godrej Consumer Products"],
  ["POLICYBZR.NS", "PB Fintech (Policybazaar)"], ["LTM.NS", "LTM (formerly LTIMindtree)"], ["GAIL.NS", "GAIL (India)"],
  ["TMPV.NS", "Tata Motors Passenger Vehicles"], ["TMCV.NS", "Tata Motors Commercial Vehicles"],
].map(([ticker, name]) => ({ ticker, name, sector: "Services" }));

test("finds the company a question is about", () => {
  const cases = {
    "Is Titan expensive vs peers?": "TITAN.NS",
    "why did L&T's margins fall": "LT.NS",
    "M&M vs Tata Steel": "M&M.NS",
    "how is Tech Mahindra doing": "TECHM.NS",
    "how is Kotak Mahindra Bank doing": "KOTAKBANK.NS",
    "what does mahindra say about tractors": "M&M.NS",
    "SBI bad loans": "SBIN.NS",
    "What is IndiGo's fair value, and should I buy it?": "INDIGO.NS",
    "Dr. Reddy's pipeline": "DRREDDY.NS",
    "Compare Trent and Titan": "TRENT.NS",
    "bajfinance growth": "BAJFINANCE.NS",
    "is polycab expensive": "POLYCAB.NS",
    "policybazaar profits": "POLICYBZR.NS",
    "LTIMindtree margins": "LTM.NS",
    "How is Tata Motors doing?": "TMPV.NS",
    "Tata Motors Commercial Vehicles debt": "TMCV.NS",
    "godrej consumer growth": "GODREJCP.NS",
    // Everyday words count when they are written like a name.
    "Is Persistent expensive?": "PERSISTENT.NS",
    "OIL dividend": "OIL.NS",
    "page": "PAGEIND.NS",
    "How do Oil India's margins look?": "OIL.NS",
    "What does oil at $90 mean for IndiGo?": "INDIGO.NS",
  };
  for (const [question, ticker] of Object.entries(cases)) {
    assert.equal(findCompany(question, companies)?.ticker, ticker, question);
  }
  // Part of a word isn't a match, and neither is a company we don't cover.
  assert.equal(findCompany("is a titanic loss possible, or a label change", companies), undefined);
  assert.equal(findCompany("Is HDFC Bank cheap?", companies), undefined);
  for (const text of ["what's the idea behind this page", "Oil prices are up", "persistent losses", "is india growing", "godrej"]) {
    assert.equal(findCompany(text, companies), undefined, text);
  }
});

test("knows the companies that aren't covered yet, and guesses the rest", () => {
  const instead = [{ ticker: "SBIN.NS", name: "State Bank of India" }];
  const all = [...companies, { ticker: "HDFCBANK.NS", name: "HDFC Bank", sector: "Services", instead }];
  assert.deepEqual(findCompany("Is HDFC Bank cheap?", all)?.instead, instead);
  assert.equal(suggest("bank", all, 9).at(-1).ticker, "HDFCBANK.NS"); // after the covered ones
  assert.equal(guessName("Is Zerodha profitable?"), "Zerodha");
  assert.equal(guessName("Why did Parle Products' margins fall in FY26?"), "Parle Products");
  assert.equal(guessName("What is a good P/E?"), undefined);
  assert.equal(guessName("Which stocks should I buy?"), undefined);
  assert.equal(readQuestion("Is Titan cheap?", all).company.ticker, "TITAN.NS");
  assert.deepEqual(readQuestion("is hdfc bank cheap?", all).missing, { name: "HDFC Bank", instead });
  assert.deepEqual(readQuestion("zerodha", all).missing, { name: "zerodha", instead: [] });
  assert.deepEqual(readQuestion("Which Tata company is cheapest?", all), {}); // several, so ask which
  assert.deepEqual(readQuestion("what is a good margin?", all), {});
  assert.equal(otherCompany("Is Titan better than HDFC Bank?", "TITAN.NS", all), "HDFC Bank");
  assert.equal(otherCompany("What do you think of Zerodha?", "TITAN.NS", all), "Zerodha");
  assert.equal(otherCompany("Is Titan expensive vs peers?", "TITAN.NS", all), undefined);
  assert.equal(otherCompany("Why did its margins fall in FY2025?", "TITAN.NS", all), undefined);
  assert.equal(notCovered("HDFC Bank", ["A", "B", "C"]), "HDFC Bank isn't in our coverage yet. Try A, B or C instead.");
  assert.equal(notCovered("Zerodha", []), "Zerodha isn't in our coverage yet.");
});

test("suggests companies while typing", () => {
  assert.deepEqual(suggest("baj", companies, 5).map((c) => c.ticker), ["BAJFINANCE.NS", "BAJAJFINSV.NS"]);
  assert.equal(suggest("mahindra", companies, 1)[0].ticker, "M&M.NS");
  assert.deepEqual(suggest("", companies, 5), []);
});

test("numbers each source once and finds what is behind it", () => {
  const call = "Earnings call, November 2026, page 5";
  const steps = [
    { id: "1", tool: "get_ratios", input: "", summary: "4 years", output: { source: "Yahoo Finance via yfinance" } },
    { id: "2", tool: "get_dcf", input: "", summary: "DCF", output: { source: "NiftyLens DCF" } },
    {
      id: "3", tool: "search_documents", input: "", summary: "2 passages",
      links: [{ title: call, url: "a.pdf#page=5" }, { title: "Annual report FY2026, page 9", url: "b.pdf#page=9" }],
      output: { excerpts: [{ citation: `Source: ${call}`, text: "Orders grew.", url: "a.pdf#page=5" }] },
    },
  ];
  const yahoo = "Source: Yahoo Finance via yfinance, as of 2026-12-22";
  const { text, sources, uncited } = noteSources(
    `ROE was 20% (${yahoo}). Orders grew (Source: ${call}; ${yahoo}; ${yahoo}). Worth more (Source: NiftyLens DCF, as of 2026-12-22).`,
    steps,
  );
  assert.equal(text, "ROE was 20%[1](#source-1). Orders grew[2](#source-2)[1](#source-1). Worth more[3](#source-3).");
  assert.deepEqual(sources.map((s) => s.kind), ["data", "filing", "dcf"]);
  assert.equal(sources[0].title, "Yahoo Finance via yfinance, as of 22 December 2026");
  assert.deepEqual(sources[0].lookups, [{ tool: "get_ratios", summary: "4 years" }]);
  assert.deepEqual(sources[1].excerpts, ["Orders grew."]);
  assert.equal(sources[1].url, "a.pdf#page=5");
  assert.deepEqual(uncited.map((link) => link.url), ["b.pdf#page=9"]);
});

test("suggests three follow-ups that haven't been covered", () => {
  const first = { question: "Is it expensive vs peers?", steps: [{ id: "1", tool: "compare_peers", input: "" }] };
  const ideas = followUps([first], "company", true);
  assert.equal(ideas.length, 3);
  assert.ok(!ideas.some((idea) => /peers/.test(idea)));
  assert.ok(!followUps([first], "bank", true).some((idea) => /debt|price need/.test(idea)));
  // Nothing about management where there are no earnings calls to search.
  assert.ok(!followUps([], "company", false).some((idea) => /management/.test(idea)));
  const everything = ["search_documents", "compare_peers", "get_dcf", "get_valuation_range", "get_ratios", "get_financials", "get_price_history"];
  assert.equal(followUps([{ question: "Overview", steps: everything.map((tool) => ({ id: tool, tool, input: "" })) }], "company", false).length, 3);
});

test("a source can have brackets of its own", () => {
  const { text, sources } = noteSources(
    "ROE was 31% (up from 29%) (Source: Yahoo Finance via yfinance (converted from US dollars), as of 2026-12-23).",
    [],
  );
  assert.equal(text, "ROE was 31% (up from 29%)[1](#source-1).");
  assert.equal(sources[0].title, "Yahoo Finance via yfinance (converted from US dollars), as of 23 December 2026");
});
