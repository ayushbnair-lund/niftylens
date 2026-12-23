"use client"; // follows the scroll wheel

import "lenis/dist/lenis.css";
import { useEffect } from "react";
import { loadGsap } from "@/lib/browser/gsap";

// Makes scrolling on the front page glide. The app itself scrolls normally.
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let left = false;
    let stop = () => {};
    Promise.all([loadGsap(), import("lenis")]).then(([{ gsap, ScrollTrigger }, { default: Lenis }]) => {
      if (left) return;
      const lenis = new Lenis({ anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      stop = () => {
        gsap.ticker.remove(tick);
        lenis.destroy();
      };
    });
    return () => {
      left = true;
      stop();
    };
  }, []);
  return null;
}
