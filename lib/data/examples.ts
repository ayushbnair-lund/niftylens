// The example questions on the home page. Each has a saved note in the database
// (agent_runs.is_example), so it opens instantly and works even when the AI's daily
// limit is used up. A question without a saved note is asked live instead.

export const EXAMPLES = [
  { ticker: "TITAN.NS", name: "Titan", question: "Is Titan expensive vs peers?" },
  { ticker: "ASIANPAINT.NS", name: "Asian Paints", question: "Why did Asian Paints' margins fall?" },
  { ticker: "BEL.NS", name: "Bharat Electronics", question: "How big is Bharat Electronics' order book?" },
  { ticker: "AXISBANK.NS", name: "Axis Bank", question: "What does Axis Bank's management say about bad loans?" },
  { ticker: "ITC.NS", name: "ITC", question: "What growth does ITC's share price assume?" },
  { ticker: "INDIGO.NS", name: "IndiGo", question: "What is IndiGo's fair value, and should I buy it?" },
];

// Offered when someone asks for a company we have never heard of.
export const POPULAR = EXAMPLES.slice(0, 3).map(({ ticker, name }) => ({ ticker, name }));

// The questions on the dashboard, by subject.
const [titan, asianPaints, bel, axis, itc] = EXAMPLES;
export const SUGGESTIONS = [
  { group: "Valuation", questions: [titan, itc] },
  {
    group: "Margins",
    questions: [asianPaints, { ticker: "TCS.NS", name: "TCS", question: "How have TCS's margins changed over four years?" }],
  },
  { group: "Management commentary", questions: [bel, axis] },
  {
    group: "Risks",
    questions: [
      { ticker: "TATASTEEL.NS", name: "Tata Steel", question: "What risks does Tata Steel's annual report describe?" },
      { ticker: "ADANIENT.NS", name: "Adani Enterprises", question: "How has Adani Enterprises' debt changed?" },
    ],
  },
];
