import { connection } from "next/server";
import { Suspense } from "react";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { MarketClock } from "@/components/shell/MarketClock";
import { SearchButton } from "@/components/shell/SearchButton";
import { Sidebar } from "@/components/shell/Sidebar";
import { TabBar } from "@/components/shell/TabBar";
import { getCompanyList, getDataStatus } from "@/lib/companies";

async function Palette() {
  await connection(); // read the database on each visit, not when the site is built
  return <CommandPalette companies={await getCompanyList()} />;
}

async function Freshness() {
  await connection();
  const { date } = await getDataStatus();
  // "23 December 2026" becomes "23 Dec".
  return <>Prices as of {date.replace(/^(\d+) (\w{3})\w* \d+$/, "$1 $2")}</>;
}

// The frame around every page of the app: menu, top bar and disclaimer. It stays
// in place while you move between pages.
export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex">
      <Suspense fallback={<div className="hidden w-56 shrink-0 border-r border-line bg-raise md:block closed:w-[3.75rem]" />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col pb-16 md:pb-0 print:pb-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-background px-4 sm:px-6 print:hidden">
          <SearchButton />
          <div className="flex items-center gap-5 text-xs text-muted">
            <MarketClock />
            <span className="hidden whitespace-nowrap lg:inline">
              <Suspense fallback={<span className="inline-block w-28" />}>
                <Freshness />
              </Suspense>
            </span>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-8 sm:px-6 sm:py-10 print:p-0">
          {children}
        </main>
        <footer className="px-4 py-5 text-xs text-faint sm:px-6">Educational project. Not investment advice.</footer>
      </div>
      <Suspense>
        <TabBar />
      </Suspense>
      <Suspense>
        <Palette />
      </Suspense>
    </div>
  );
}
