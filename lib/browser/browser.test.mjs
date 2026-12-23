// Tests for the market clock and for finding the company in a question. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { findCompany, suggest } from "./find-company.ts";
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
  };
  for (const [question, ticker] of Object.entries(cases)) {
    assert.equal(findCompany(question, companies)?.ticker, ticker, question);
  }
  // Part of a word isn't a match, and neither is a company we don't cover.
  assert.equal(findCompany("is a titanic loss possible, or a label change", companies), undefined);
  assert.equal(findCompany("Is HDFC Bank cheap?", companies), undefined);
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
  const ideas = followUps([first], "company");
  assert.equal(ideas.length, 3);
  assert.ok(!ideas.some((idea) => /peers/.test(idea)));
  assert.ok(!followUps([first], "lender").some((idea) => /debt|price need/.test(idea)));
  const everything = ["search_documents", "compare_peers", "get_dcf", "get_valuation_range", "get_ratios", "get_financials", "get_price_history"];
  assert.equal(followUps([{ question: "Overview", steps: everything.map((tool) => ({ id: tool, tool, input: "" })) }], "company").length, 3);
});

test("a source can have brackets of its own", () => {
  const { text, sources } = noteSources(
    "ROE was 31% (up from 29%) (Source: Yahoo Finance via yfinance (converted from US dollars), as of 2026-12-23).",
    [],
  );
  assert.equal(text, "ROE was 31% (up from 29%)[1](#source-1).");
  assert.equal(sources[0].title, "Yahoo Finance via yfinance (converted from US dollars), as of 23 December 2026");
});
