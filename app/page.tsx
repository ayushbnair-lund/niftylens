import Link from "next/link";

// Example questions. Each one opens that company's research page.
const examples = [
  { ticker: "TITAN.NS", question: "Is Titan expensive vs peers?" },
  { ticker: "ASIANPAINT.NS", question: "Why did Asian Paints' margins fall?" },
];

// Home page ("/"). The stock search box will be added here.
export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">
        AI equity research for Indian stocks
      </h1>
      <p className="mt-3 text-muted">
        Pick an NSE-listed company, ask a question, and get a short research
        note where every number is sourced and dated.
      </p>

      <h2 className="mt-10 font-mono text-sm text-accent">Example questions</h2>
      <ul className="mt-3 space-y-2">
        {examples.map((example) => (
          <li key={example.ticker}>
            <Link
              href={`/research/${example.ticker}`}
              className="block border border-line px-4 py-3 hover:border-accent"
            >
              {example.question}
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-sm text-muted">Stock search: not built yet.</p>
    </>
  );
}
