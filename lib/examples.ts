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

export const researchLink = (ticker: string, question?: string) =>
  `/research/${encodeURIComponent(ticker)}${question ? `?q=${encodeURIComponent(question)}` : ""}`;
