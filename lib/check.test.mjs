// Tests of the safety check. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { unmatchedCitations, unmatchedNumbers } from "./check.ts";

const source = '{"roe":"37.1% (up from 31.8%)","revenue":"₹87,584 crore","as_of":"2026-12-22","change":"-4.2%"}';

test("numbers from the tools pass, however they are written", () => {
  assert.deepEqual(
    unmatchedNumbers("ROE is 37.1%, revenue ₹87584 crore, down 4.2% (as of 2026-12-22).", source),
    [],
  );
});

test("made-up numbers are caught", () => {
  assert.deepEqual(unmatchedNumbers("Interest coverage of 2.17x and ROE of 37.2%.", source), ["2.17", "37.2"]);
});

test("small counts are fine, small figures are not", () => {
  assert.deepEqual(unmatchedNumbers("Over 4 years, for 2 reasons.", source), []);
  assert.deepEqual(unmatchedNumbers("Debt is 3x, up 5%, or ₹7 a share.", source), ["3", "5", "7"]);
});

test("figures are caught even when no tool was used", () => {
  assert.deepEqual(unmatchedNumbers("Revenue is ₹87,584 crore.", "Company: Titan (TITAN.NS)"), ["87,584"]);
});

test("documents must be cited with a page the search returned", () => {
  const found = '"citation":"Source: Earnings call, November 2026, page 5"';
  assert.deepEqual(unmatchedCitations("Demand rose (Source: Earnings call, November 2026, page 5).", found), []);
  assert.deepEqual(unmatchedCitations("(Source: Earnings call, November 2026, page 51)", found), [
    "Earnings call, November 2026, page 51",
  ]);
  assert.deepEqual(unmatchedCitations("(Source: Annual report FY2026, page 5)", found), ["Annual report FY2026, page 5"]);
  assert.deepEqual(unmatchedCitations("(Source: Earnings call, November 2026)", found), ["Earnings call, November 2026"]);
});
