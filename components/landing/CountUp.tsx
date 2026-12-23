"use client"; // counts in the browser

import { animate, useInView } from "motion/react";
import { useEffect, useRef } from "react";
import { useStill } from "@/lib/browser/use-still";

// A number that counts up when you first see it. The page arrives with the final number
// in place, so it is right even if nothing moves.
export function CountUp({ value }: { value: number }) {
  const text = useRef<HTMLSpanElement>(null);
  const seen = useInView(text, { once: true, amount: 1 });
  const still = useStill();
  useEffect(() => {
    if (!seen || still) return;
    const counting = animate(0, value, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (now) => {
        if (text.current) text.current.textContent = String(Math.round(now));
      },
    });
    return () => counting.stop();
  }, [seen, still, value]);
  return <span ref={text}>{value}</span>;
}
