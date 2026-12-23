"use client"; // opens with ⌘K and reacts to typing

import { Command } from "cmdk";
import { ArrowRight, MessageCircleQuestion } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useState } from "react";
import { PAGES } from "@/components/shell/pages";
import { readQuestion, suggest } from "@/lib/browser/find-company";
import { POPULAR } from "@/lib/data/examples";
import { notCovered } from "@/lib/format";
import type { Listed } from "@/lib/types";
import { companyLink, researchLink } from "@/lib/links";
import { onOpenPalette } from "@/lib/browser/palette";

// The command palette: find a company, jump to a page, or type a question and press
// Enter to ask the agent. If it can't tell which company a question is about, it
// keeps the question and asks you to pick the company. For a company that isn't covered
// yet, it says so and offers similar ones.

const item =
  "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm data-[selected=true]:bg-surface-2";
const group =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-faint";

export function CommandPalette({ companies }: { companies: Listed[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [question, setQuestion] = useState(""); // waiting for a company

  useEffect(() => {
    const stop = onOpenPalette((waiting) => {
      setText("");
      setQuestion(waiting);
      setOpen(true);
    });
    function shortcut(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setText("");
        setQuestion("");
        setOpen((old) => !old);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => {
      stop();
      window.removeEventListener("keydown", shortcut);
    };
  }, []);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  const typed = text.trim();
  const { company: about, missing } = readQuestion(typed, companies);
  const found = typed ? suggest(typed, companies, question ? 45 : 6) : question ? companies.slice(0, 45) : [];
  const matches = found.filter((company) => !company.instead);
  const pages = question ? [] : PAGES.filter(({ label }) => label.toLowerCase().includes(typed.toLowerCase()));
  // One word, or the name of a company or page, is a search. The rest is a question.
  const nothing = matches.length === 0 && pages.length === 0;
  const unknown = found.find((company) => company.instead); // half of its name is enough
  const gap = missing?.instead.length ? missing : !typed || !nothing ? undefined : unknown ? { name: unknown.name, instead: unknown.instead! } : missing;
  const instead = gap && (gap.instead.length > 0 ? gap.instead : POPULAR).filter((other) => !matches.some((company) => company.ticker === other.ticker));
  const canAsk = !question && !gap && /\s|\?/.test(typed) && nothing;

  function ask() {
    if (about) return go(researchLink(about.ticker, typed));
    setQuestion(typed);
    setText("");
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-3 top-3 z-50 mx-auto max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-raise shadow-2xl shadow-black focus:outline-none sm:top-[14vh]"
        >
          <Dialog.Title className="sr-only">Search or ask</Dialog.Title>
          <Command shouldFilter={false} loop label="Search or ask">
            {question && (
              <p className="border-b border-line px-4 py-3 text-sm">
                <span className="text-muted">Which company is this about? </span>
                {question}
              </p>
            )}
            <Command.Input
              autoFocus
              value={text}
              onValueChange={setText}
              maxLength={300}
              placeholder={question ? "Type a company name" : "Find a company or page, or type a question"}
              className="w-full border-b border-line bg-transparent px-4 py-4 placeholder:text-faint focus:outline-none"
            />
            <Command.List className="max-h-[min(24rem,60dvh)] overflow-y-auto overscroll-contain p-2">
              {gap && <p role="status" className="px-3 pb-1 pt-3 text-sm text-muted">{notCovered(gap.name, [])}</p>}
              {instead && instead.length > 0 && (
                <Command.Group heading="Try one of these instead" className={group}>
                  {instead.map((company) => (
                    <Command.Item
                      key={company.ticker}
                      value={`instead ${company.ticker}`}
                      onSelect={() => go(question ? researchLink(company.ticker, question) : companyLink(company.ticker))}
                      className={item}
                    >
                      <span className="truncate">{company.name}</span>
                      <span className="ml-auto shrink-0 font-mono text-xs text-muted">{company.ticker.replace(".NS", "")}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {matches.length > 0 && (
                <Command.Group heading="Companies" className={group}>
                  {matches.map((company) => (
                    <Command.Item
                      key={company.ticker}
                      value={company.ticker}
                      onSelect={() => go(question ? researchLink(company.ticker, question) : companyLink(company.ticker))}
                      className={item}
                    >
                      <span className="truncate">{company.name}</span>
                      <span className="ml-auto shrink-0 font-mono text-xs text-muted">{company.ticker.replace(".NS", "")}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {canAsk && (
                <Command.Group heading="Ask the agent" className={group}>
                  <Command.Item value="ask" onSelect={ask} className={item}>
                    <MessageCircleQuestion aria-hidden="true" strokeWidth={1.75} className="size-[18px] shrink-0 text-accent" />
                    <span className="min-w-0 truncate">{typed}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted">{about ? about.name : "Pick a company"}</span>
                  </Command.Item>
                </Command.Group>
              )}
              {pages.length > 0 && (
                <Command.Group heading="Pages" className={group}>
                  {pages.map(({ href, label, icon: Icon }) => (
                    <Command.Item key={href} value={href} onSelect={() => go(href)} className={item}>
                      <Icon aria-hidden="true" strokeWidth={1.75} className="size-[18px] shrink-0 text-muted" />
                      {label}
                      <ArrowRight aria-hidden="true" strokeWidth={1.75} className="ml-auto size-4 text-faint" />
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {typed && nothing && !canAsk && !gap && (
                <p className="px-3 py-6 text-sm text-muted">
                  {question ? "No company matches. Try its full name." : "No company or page matches. Keep typing to ask it as a question."}
                </p>
              )}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
