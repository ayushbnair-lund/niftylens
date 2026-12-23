"use client"; // reacts to typing

import { Command } from "cmdk";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useState } from "react";
import { LINES, MOST } from "@/components/compare/lines";
import { readQuestion, suggest } from "@/lib/browser/find-company";
import { POPULAR } from "@/lib/data/examples";
import { notCovered } from "@/lib/format";
import { compareLink } from "@/lib/links";
import type { Listed } from "@/lib/types";

// The companies being compared, each with its line, and a button to add another.
export function CompanyPicker({ companies, picked }: { companies: Listed[]; picked: { ticker: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const show = (list: { ticker: string }[]) => router.push(compareLink(list.map((company) => company.ticker)), { scroll: false });
  const others = companies.filter((company) => !picked.some((other) => other.ticker === company.ticker));
  const found = text.trim() ? suggest(text, others, 50) : others.slice(0, 50);
  const matches = found.filter((company) => !company.instead);
  // Nothing to add: is it a company that isn't covered yet?
  const unknown = matches.length === 0 ? found[0] : undefined;
  const gap = matches.length > 0 ? undefined : unknown ? { name: unknown.name, instead: unknown.instead! } : readQuestion(text, companies).missing;
  const instead = gap ? (gap.instead.length > 0 ? gap.instead : POPULAR).filter((other) => others.some((company) => company.ticker === other.ticker)) : [];

  return (
    <div className="flex flex-wrap items-center gap-2">
      {picked.map((company, index) => (
        <span key={company.ticker} className="flex items-center gap-2.5 rounded-full border border-line-strong bg-raise py-1.5 pl-4 pr-1.5">
          <svg aria-hidden="true" viewBox="0 0 22 4" className="w-[22px]">
            <line x1="0" x2="22" y1="2" y2="2" stroke={LINES[index].colour} strokeWidth="2.5" strokeDasharray={LINES[index].dash} />
          </svg>
          {company.name}
          <button
            type="button"
            aria-label={`Remove ${company.name}`}
            onClick={() => show(picked.filter((other) => other !== company))}
            className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </span>
      ))}
      {picked.length < MOST && (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger className="flex items-center gap-2 rounded-full border border-dashed border-line-strong px-4 py-2 text-muted transition-colors hover:border-faint hover:text-foreground">
            <Plus aria-hidden="true" className="size-4 text-accent" />
            Add a company
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="start" sideOffset={8} collisionPadding={12} className="z-40 w-72 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-2xl shadow-black">
              <Command shouldFilter={false} loop label="Add a company">
                <Command.Input value={text} onValueChange={setText} placeholder="Type a company name" className="w-full border-b border-line bg-transparent px-4 py-3 placeholder:text-faint focus:outline-none" />
                <Command.List className="max-h-72 overflow-y-auto overscroll-contain p-1.5">
                  {gap && <p role="status" className="px-3 py-2 text-sm text-muted">{notCovered(gap.name, [])}{instead.length > 0 && " Try one of these:"}</p>}
                  {[...matches, ...instead].map((company) => (
                    <Command.Item
                      key={company.ticker}
                      value={company.ticker}
                      onSelect={() => {
                        setOpen(false);
                        setText("");
                        show([...picked, company]);
                      }}
                      className="cursor-pointer rounded-lg px-3 py-2 text-sm data-[selected=true]:bg-surface-2"
                    >
                      {company.name}
                    </Command.Item>
                  ))}
                  {matches.length === 0 && !gap && <p className="px-3 py-4 text-sm text-muted">No company matches.</p>}
                </Command.List>
              </Command>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
