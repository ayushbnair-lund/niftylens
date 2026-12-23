"use client"; // switches tabs in the browser

import { Tabs } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { quietTabs } from "@/lib/browser/quiet-tabs";

// The tabs on a company's profile. The open tab is kept in the web address, such as
// #valuation, so a link can point straight at it.

export function ProfileTabs({ tabs, action }: { tabs: { id: string; label: string; content: ReactNode }[]; action: ReactNode }) {
  const [open, setOpen] = useState(tabs[0].id);
  useEffect(() => {
    const wanted = location.hash.slice(1);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows the address
    if (tabs.some((tab) => tab.id === wanted)) setOpen(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the page opens
  }, []);

  function pick(id: string) {
    setOpen(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  return (
    <Tabs.Root value={open} onValueChange={pick} className="mt-10">
      <div className="sticky top-14 z-10 -mx-4 flex items-center justify-between gap-6 border-b border-line bg-background px-4 sm:-mx-6 sm:px-6 print:hidden">
        <Tabs.List {...quietTabs} aria-label="About this company" className="flex gap-5 overflow-x-auto">
          {tabs.map(({ id, label }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              className="shrink-0 border-b-2 border-transparent py-3.5 text-sm text-muted transition-colors hover:text-foreground data-[state=active]:border-accent data-[state=active]:text-foreground"
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <div className="hidden shrink-0 lg:block">{action}</div>
      </div>
      {tabs.map(({ id, content }) => (
        <Tabs.Content key={id} value={id} className="pt-8 focus:outline-none">
          {content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
