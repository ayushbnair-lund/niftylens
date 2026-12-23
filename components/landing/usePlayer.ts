"use client"; // keeps time in the browser

import { useInView } from "motion/react";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { framesOf } from "@/lib/browser/replay";
import type { SavedRun } from "@/lib/types";
import { useStill } from "@/lib/browser/use-still";

// Plays a saved run like a video: play, pause, and speed. It starts by itself when it
// scrolls into view. For people who ask their device for less motion it opens on the
// finished note, and only plays if they press play.

export function usePlayer(run: SavedRun, box: RefObject<HTMLElement | null>) {
  const frames = useMemo(() => framesOf(run), [run]);
  const last = frames.length - 1;
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const [speed, setSpeed] = useState(1);
  const still = useStill();
  const seen = useInView(box, { once: true, margin: "0px 0px -30% 0px" });
  const playing = on && at < last;

  useEffect(() => {
    if (!seen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts when it is first seen
    if (still) setAt(last);
    else setOn(true);
  }, [seen, still, last]);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setAt(at + 1), frames[at].wait / speed);
    return () => clearTimeout(timer);
  }, [playing, at, speed, frames]);

  return {
    ...frames[at],
    playing,
    finished: at === last,
    speed,
    setSpeed,
    toggle() {
      if (at === last) setAt(0); // play it again from the start
      setOn(!playing);
    },
  };
}
