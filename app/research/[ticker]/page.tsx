import { Suspense } from "react";

// The parts this page will have once the agent is built.
const sections = [
  "Question box",
  "Live agent steps",
  "Research note",
  "Charts and peer comparison",
];

// Research page. [ticker] in the folder name is a blank that the web address
// fills in, so this one file serves /research/TITAN.NS and every other company.
export default function ResearchPage({
  params,
}: PageProps<"/research/[ticker]">) {
  return (
    <>
      <h1 className="font-mono text-3xl font-semibold">
        {/* The ticker is only known when someone visits, so Next.js needs a
            fallback to show while it reads the address. */}
        <Suspense fallback="Loading...">
          {params.then(({ ticker }) => decodeURIComponent(ticker))}
        </Suspense>
      </h1>

      <ul className="mt-8 space-y-2">
        {sections.map((section) => (
          <li key={section} className="border border-line px-4 py-3">
            {section} <span className="text-muted">(not built yet)</span>
          </li>
        ))}
      </ul>
    </>
  );
}
