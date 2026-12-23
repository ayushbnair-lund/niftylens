"use client"; // drawn on a canvas in the browser

import { useEffect, useRef } from "react";

// A range of hills drawn in dots, like the one on Ayush's portfolio. The skyline of
// each hill is a company's real share price. It is only a picture, so screen readers
// skip it.

const DOT = 3; // the size of one dot, in pixels
// The usual pattern for shading with dots: a dot is drawn where the shade is
// stronger than the number at its place in this square.
const PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

// Each hill is a list of heights from 0 to 1. The first is furthest away.
export function DitherRidges({ hills, className = "" }: { hills: number[][]; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen) return;

    function draw() {
      const { width, height } = element!.getBoundingClientRect();
      const [across, down] = [Math.ceil(width / DOT), Math.ceil(height / DOT)];
      if (!across || !down) return;
      element!.width = across; // one real pixel per dot. The browser scales it up
      element!.height = down;
      hills.forEach((hill, layer) => {
        const near = (layer + 1) / hills.length;
        const base = down * (0.38 + 0.3 * near); // where the hill's foot would be
        const tall = down * 0.42;
        for (let x = 0; x < across; x++) {
          const place = (x / across) * (hill.length - 1);
          const left = Math.floor(place);
          const height = hill[left] + ((hill[left + 1] ?? hill[left]) - hill[left]) * (place - left);
          const top = Math.round(base - height * tall);
          pen!.clearRect(x, top, 1, down - top); // hides the hills behind
          for (let y = top; y < down; y++) {
            const depth = (y - top) / (down * 0.5);
            const shade = y === top ? 1 : (0.5 * near + 0.12) * (1 - depth);
            if (shade <= PATTERN[(y % 4) * 4 + (x % 4)]) continue;
            pen!.fillStyle = y === top && layer === hills.length - 1 ? "#ffc629" : `rgb(${[88, 80, 58].map((c) => Math.round(c * (0.45 + 0.55 * near))).join(" ")})`;
            pen!.fillRect(x, y, 1, 1);
          }
        }
      });
    }

    const watcher = new ResizeObserver(draw);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [hills]);

  return <canvas ref={canvas} aria-hidden="true" className={`[image-rendering:pixelated] print:hidden ${className}`} />;
}
