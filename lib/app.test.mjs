// Tests for the market clock and for finding the company in a question. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { findCompany, suggest } from "./find-company.ts";
import { marketStatus } from "./market.ts";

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
