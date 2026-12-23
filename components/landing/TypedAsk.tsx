"use client"; // types the questions out

import { ArrowUp } from "lucide-react";
import { useInView } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStill } from "@/lib/browser/use-still";

// A big question box that types out one example after another. Clicking it opens the
// app with the question on screen already filled in.

export function TypedAsk({ questions }: { questions: string[] }) {
  const box = useRef<HTMLAnchorElement>(null);
  const visible = useInView(box);
  const still = useStill();
  const [at, setAt] = useState({ question: 0, letters: 0 });
  const question = questions[at.question];
  const typed = still ? question : question.slice(0, at.letters);

  useEffect(() => {
    if (!visible || still) return;
    const finished = at.letters === question.length;
    const timer = setTimeout(
      () => setAt(finished ? { question: (at.question + 1) % questions.length, letters: 0 } : { ...at, letters: at.letters + 1 }),
      finished ? 2200 : 42,
    );
    return () => clearTimeout(timer);
  }, [at, visible, still, question, questions.length]);

  return (
    <Link
      ref={box}
      prefetch={false}
      href={`/app?q=${encodeURIComponent(question)}`}
      aria-label="Ask a question in the app"
      className="group flex items-center gap-4 rounded-full border border-line-strong bg-surface p-2.5 pl-6 transition-colors hover:border-accent sm:p-4 sm:pl-10"
    >
      <span className="min-w-0 flex-1 truncate text-base sm:text-2xl lg:text-3xl">
        {typed}
        <span aria-hidden="true" className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[0.2em] bg-accent" />
      </span>
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-black transition group-hover:brightness-110 sm:size-14">
        <ArrowUp strokeWidth={2.25} className="size-5 sm:size-6" />
      </span>
    </Link>
  );
}
