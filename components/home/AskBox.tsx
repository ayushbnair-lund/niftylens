"use client"; // reacts to typing

import { ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { readQuestion, suggest } from "@/lib/browser/find-company";
import { openPalette } from "@/lib/browser/palette";
import { POPULAR } from "@/lib/data/examples";
import { notCovered } from "@/lib/format";
import { researchLink } from "@/lib/links";
import type { Listed } from "@/lib/types";

// The big question box. As you type a company's name it offers to finish it, and
// once it knows which company you mean, it says so. If that company isn't covered
// yet, it says that too, and offers similar ones.

export function AskBox({ companies, autoFocus = false, start = "" }: { companies: Listed[]; autoFocus?: boolean; start?: string }) {
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(start);
  const [asked, setAsked] = useState(""); // what was typed when Enter was last pressed

  const typed = text.trim();
  const { company: about, missing } = readQuestion(typed, companies);
  // A name we know is answered at once. For one we have never heard of, wait for Enter:
  // half a name looks the same.
  const gap = missing && (missing.instead.length > 0 || asked === typed) ? missing : undefined;
  const instead = gap && (gap.instead.length > 0 ? gap.instead : POPULAR);
  const lastWord = typed.split(/\s+/).at(-1) ?? "";
  const chips = !about && !gap && lastWord.length > 1 ? suggest(lastWord, companies, 4).filter((company) => !company.instead) : [];
  // Only a company's name, with no question: open its page without asking anything.
  const onlyName = about && [about.name, about.ticker, about.ticker.replace(".NS", "")].some((name) => name.toLowerCase() === typed.toLowerCase());

  function finish(name: string) {
    setText(`${text.slice(0, text.lastIndexOf(lastWord))}${name} `);
    box.current?.focus();
  }

  // Puts a covered company in place of the one that isn't, and keeps the question.
  function swap(name: string) {
    const place = gap ? text.toLowerCase().indexOf(gap.name.toLowerCase()) : -1;
    setText(place < 0 ? `${name} ` : `${text.slice(0, place)}${name}${text.slice(place + gap!.name.length)}`);
    box.current?.focus();
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!typed) return box.current?.focus();
        if (about) router.push(researchLink(about.ticker, onlyName ? undefined : typed));
        else if (missing) setAsked(typed);
        else openPalette(typed); // asks which company
      }}
    >
      <div className="flex items-center gap-2 rounded-full border border-line-strong bg-surface p-1.5 pl-5 transition-colors focus-within:border-accent">
        <input
          ref={box}
          autoFocus={autoFocus}
          aria-label="Your question"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={300}
          placeholder="Search or ask about a company"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-2 text-base placeholder:text-faint focus:outline-none sm:text-lg"
        />
        <button
          type="submit"
          aria-label="Ask"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-black transition hover:brightness-110 active:scale-95"
        >
          <ArrowUp aria-hidden="true" strokeWidth={2.25} className="size-5" />
        </button>
      </div>
      {/* A fixed height, so nothing below jumps when the chips appear. */}
      <div aria-live="polite" className="mt-3 flex min-h-8 flex-wrap items-center gap-2 px-1 text-sm">
        {about && (
          <p className="text-muted">
            {onlyName ? "Opens" : "Asks about"} <span className="text-foreground">{about.name}</span>
          </p>
        )}
        {gap && <p className="w-full text-muted">{notCovered(gap.name, [])} Try one of these:</p>}
        {(instead ?? chips).map((company) => (
          <button
            key={company.ticker}
            type="button"
            onClick={() => (gap ? swap(company.name) : finish(company.name))}
            className="rounded-full border border-line-strong px-3 py-1 text-muted transition-colors hover:border-faint hover:text-foreground"
          >
            {company.name}
          </button>
        ))}
      </div>
    </form>
  );
}
