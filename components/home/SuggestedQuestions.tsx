import Link from "next/link";
import { SUGGESTIONS } from "@/lib/data/examples";
import { researchLink } from "@/lib/links";

// Questions to start with, by subject. Clicking one asks it.
export function SuggestedQuestions() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {SUGGESTIONS.map(({ group, questions }) => (
        <section key={group} className="rounded-xl border border-line bg-raise p-2">
          <h2 className="px-3 pb-1 pt-2 text-sm text-muted">{group}</h2>
          <ul>
            {questions.map(({ ticker, question }) => (
              <li key={question}>
                <Link href={researchLink(ticker, question)} className="block rounded-lg px-3 py-2.5 text-pretty leading-6 transition-colors hover:bg-surface-2">
                  {question}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
