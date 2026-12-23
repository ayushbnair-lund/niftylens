"use client"; // builds itself as you scroll

import { useEffect, useRef, type ReactNode } from "react";
import { TOOL_NAMES } from "@/components/shared/AgentTimeline";
import { Note } from "@/components/shared/Note";
import { loadGsap } from "@/lib/browser/gsap";
import type { SavedRun } from "@/lib/types";

// The site's own colours (see app/globals.css). The animation library needs them written out.
const [FAINT, MUTED, BRIGHT, LINE] = ["#8d8877", "#aca798", "#f4f1e8", "#26231a"];

// How a note gets made, in four parts. On a wide screen the section holds still while
// you scroll, and the diagram builds up. On a phone, and for people who ask their
// device for less motion, it is simply all there.

export function HowItWorks({
  figures,
  run,
}: {
  figures: { title: string; source: string; rows: [string, string][] };
  run: SavedRun;
}) {
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    let left = false;
    let stop = () => {};
    loadGsap().then(({ gsap }) => {
      if (left) return;
      const media = gsap.matchMedia();
      stop = () => media.revert();
      media.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const all = (name: string, inside: Element = section.current!) => gsap.utils.toArray<HTMLElement>(`[data-${name}]`, inside);
        // The scroll position moves this timeline: each part gets one second of it.
        const timeline = gsap.timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: { trigger: section.current, start: "top 20%", end: "bottom bottom", scrub: 0.4 },
        });
        timeline.fromTo(all("line"), { scaleX: 0 }, { scaleX: 1, duration: 4, ease: "none" }, 0);
        all("part").forEach((part, index) => {
          const [title, ...words] = part.querySelectorAll("h3, [data-words] p");
          const dot = all("dot", part);
          timeline
            .fromTo(title, { color: FAINT }, { color: BRIGHT, duration: 0.2 }, index)
            .fromTo(words, { color: FAINT }, { color: MUTED, duration: 0.2 }, index)
            .fromTo(dot, { scale: 0.5 }, { scale: 1, duration: 0.2, ease: "back.out(3)" }, index)
            .fromTo(all("panel", part), { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.3 }, index + 0.05)
            .fromTo(all("piece", part), { autoAlpha: 0, x: index === 0 ? -36 : 0 }, { autoAlpha: 1, x: 0, duration: 0.2, stagger: 0.1 }, index + 0.2);
          // The tools this run called light up, one after another.
          const called = all("called", part);
          if (called.length) timeline.from(called, { color: FAINT, borderColor: LINE, duration: 0.12, stagger: 0.14, ease: "none" }, index + 0.35);
          // The numbered sources pop into the note.
          const chips = part.querySelectorAll("article button");
          if (chips.length) timeline.from(chips, { scale: 0, duration: 0.18, stagger: 0.12, ease: "back.out(3)" }, index + 0.4);
        });
        timeline.to({}, { duration: 0.35 }); // holds the finished picture for a moment
      });
    });
    return () => {
      left = true;
      stop();
    };
  }, []);

  const called = new Set(run.steps.map((step) => step.tool));
  return (
    <section ref={section} id="how" aria-labelledby="how-title" className="motion-safe:lg:h-[340vh]">
      <div className="mx-auto flex max-w-7xl flex-col justify-center px-5 py-24 sm:px-8 motion-safe:lg:sticky motion-safe:lg:top-0 motion-safe:lg:h-dvh motion-safe:lg:py-0">
        <h2 id="how-title" className="headline text-4xl sm:text-5xl">How a note gets made</h2>
        <div className="relative mt-12 lg:mt-16">
          <div aria-hidden="true" className="absolute left-0 right-0 top-[7px] hidden h-px bg-line-strong lg:block">
            <div data-line className="h-full origin-left bg-accent" />
          </div>
          <ol className="grid gap-x-8 gap-y-12 lg:grid-cols-4">
            <Part title="Collect" words="Python fetches prices every weekday, and accounts and new company documents every weekend.">
              {[
                ["4 years", "of accounts"],
                ["4 quarters", "of the latest profits"],
                ["2 years", "of daily share prices"],
                ["Filings", "earnings calls and annual reports"],
              ].map(([count, name]) => (
                <p key={name} data-piece className="flex items-baseline gap-3 border-b border-line py-2.5 text-sm last:border-0">
                  <span className="w-[5.5rem] shrink-0 font-mono text-foreground">{count}</span>
                  <span className="text-muted">{name}</span>
                </p>
              ))}
            </Part>
            <Part title="Calculate" words="Tested Python works out every ratio and stores it with its source. The AI never does maths.">
              <p data-piece className="pb-1 text-sm">{figures.title}</p>
              {figures.rows.map(([name, value]) => (
                <p key={name} data-piece className="flex justify-between gap-3 border-b border-line py-2 text-sm">
                  <span className="text-muted">{name}</span>
                  <span className="font-mono">{value}</span>
                </p>
              ))}
              <p data-piece className="pt-3 text-xs leading-5 text-faint">{figures.source}</p>
            </Part>
            <Part title="Look up" words="The agent picks its own tools and reads what comes back. These are the ones it called for the question below.">
              <ul className="flex flex-wrap gap-1.5">
                {TOOL_NAMES.map((tool) => (
                  <li
                    key={tool}
                    data-called={called.has(tool) ? "" : undefined}
                    className={`rounded-md border px-2 py-1.5 font-mono text-xs ${called.has(tool) ? "border-accent text-accent" : "border-line text-faint"}`}
                  >
                    {tool}
                  </li>
                ))}
              </ul>
            </Part>
            <Part title="Write" words="It writes the note with a source after each claim. Then code checks every number against what the tools returned.">
              <Note answer={openingOf(run.answer)} steps={run.steps} small />
            </Part>
          </ol>
        </div>
      </div>
    </section>
  );
}

function Part({ title, words, children }: { title: string; words: string; children: ReactNode }) {
  return (
    <li data-part className="relative">
      <span data-dot aria-hidden="true" className="block size-[15px] rounded-full border-4 border-background bg-accent" />
      <div data-words className="mt-4 lg:min-h-32">
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        <p className="mt-1.5 max-w-[44ch] text-pretty text-sm leading-6 text-muted">{words}</p>
      </div>
      <div data-panel className="mt-4 rounded-xl border border-line bg-raise p-4 lg:min-h-64">{children}</div>
    </li>
  );
}

// The first section of a note: its summary.
const openingOf = (answer: string) => answer.split(/\n(?=## )/)[0];
