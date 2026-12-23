import Link from "next/link";
import { EXAMPLES } from "@/lib/examples";
import { researchLink } from "@/lib/links";

// Questions to start with. Clicking one opens its answer.
export function ExampleQuestions() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {EXAMPLES.map(({ ticker, name, question }) => (
        <li key={ticker}>
          <Link
            href={researchLink(ticker, question)}
            className="flex h-full flex-col justify-between gap-5 rounded-xl border border-line bg-raise p-4 transition-colors hover:border-line-strong hover:bg-surface"
          >
            <span className="text-pretty leading-6">{question}</span>
            <span className="text-xs text-muted">{name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
