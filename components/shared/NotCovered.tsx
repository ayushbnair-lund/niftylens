import Link from "next/link";
import { getUncovered } from "@/lib/data/companies";
import { POPULAR } from "@/lib/data/examples";

// Shown on a company's page or research screen when we can't show that company yet.
// It offers similar ones that work, so it is never a dead end.
export async function NotCovered({ ticker, link }: { ticker: string; link: (ticker: string) => string }) {
  const known = await getUncovered(ticker);
  const instead = known?.instead?.length ? known.instead : POPULAR;
  return (
    <>
      <h1 className="text-balance text-3xl sm:text-4xl">{known?.name ?? "That company"} isn&apos;t in our coverage yet</h1>
      <p className="mt-3 max-w-[60ch] text-muted">
        {known
          ? "Its public data is incomplete or doesn't add up, so we would rather not show it. Try one of these instead:"
          : "The address may be mistyped. Search for a company by name, or try one of these:"}
      </p>
      <ul className="mt-6 flex flex-wrap gap-2">
        {instead.map((company) => (
          <li key={company.ticker}>
            <Link href={link(company.ticker)} className="inline-block rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-faint hover:bg-surface">
              {company.name}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
