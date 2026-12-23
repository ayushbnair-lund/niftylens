"use client"; // plays a saved run when the page opens

import Link from "next/link";
import { useEffect, useState } from "react";
import { AgentTimeline } from "@/components/AgentTimeline";
import { researchLink } from "@/lib/links";
import { replay } from "@/lib/replay";
import type { SavedRun, Step } from "@/lib/types";

// A real saved run on the home page, played back once, so visitors see how the
// agent works before they ask anything.

export function HeroRun({ ticker, run }: { ticker: string; run: SavedRun }) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [writing, setWriting] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let left = false;
    replay(
      run,
      (now, answer) => {
        setSteps(now);
        setWriting(answer !== "");
      },
      () => left,
    ).then(() => !left && setFinished(true));
    return () => {
      left = true;
    };
  }, [run]);

  return (
    <div className="min-h-[31rem] sm:min-h-[25rem]">
      <p className="mb-4 text-sm text-muted">
        A saved run, replayed: <span className="text-foreground">{run.question}</span>
      </p>
      <AgentTimeline steps={steps} working={!finished} writing={writing} />
      {finished && (
        <p className="arrive mt-3 text-sm">
          <Link href={researchLink(ticker, run.question)} className="text-accent underline underline-offset-4">
            Read the note it wrote
          </Link>
        </p>
      )}
    </div>
  );
}
