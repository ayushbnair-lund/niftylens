"use client"; // checks what the visitor's browser can do

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { DitherRidges } from "@/components/shared/DitherRidges";
import { useStill } from "@/lib/browser/use-still";

// Picks the picture behind the headline: the gold coin, or the flat dotted hills
// for people who ask for less motion and browsers that can't draw in 3D.

const GoldDust = dynamic(() => import("./GoldDust"), { ssr: false }); // big, so it loads after the words

function canDraw3D() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export function HeroScene({ ridges, hills }: { ridges: number[][]; hills: number[][] }) {
  const [scene, setScene] = useState<"wait" | "flat" | "3d">("wait");
  const [ready, setReady] = useState(false);
  const still = useStill();
  const show = useCallback(() => setReady(true), []);
  const giveUp = useCallback(() => setScene("flat"), []);

  // Without the coin there is nothing to scroll through, so the opening becomes one plain
  // screen (see "The front page's opening" in app/globals.css).
  useEffect(() => {
    if (scene !== "flat") return;
    document.getElementById("hero")!.dataset.flat = "yes";
    window.dispatchEvent(new Event("resize")); // the page got shorter, so the scroll animations measure again
  }, [scene]);

  // The words come first: the picture waits until the page has nothing else to do.
  useEffect(() => {
    const choose = () => setScene(!still && ridges.length > 1 && canDraw3D() ? "3d" : "flat");
    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(choose, 600); // Safari
      return () => clearTimeout(timer);
    }
    const waiting = requestIdleCallback(choose, { timeout: 2000 });
    return () => cancelIdleCallback(waiting);
  }, [still, ridges]);

  if (scene === "flat") return <DitherRidges hills={hills} className="absolute inset-x-0 bottom-0 h-3/5 w-full" />;
  return scene === "3d" ? (
    <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? "" : "opacity-0"}`}>
      <GoldDust prices={ridges} onReady={show} onSlow={giveUp} />
    </div>
  ) : null;
}
