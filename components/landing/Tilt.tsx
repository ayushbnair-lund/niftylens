"use client"; // follows the mouse

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { ReactNode } from "react";
import { useStill } from "@/lib/browser/use-still";

// A card that tips towards the mouse, by a few degrees at most.
export function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const still = useStill();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const soft = { stiffness: 180, damping: 22 };
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-3, 3]), soft);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [2.5, -2.5]), soft);
  return (
    <motion.article
      style={{ rotateX, rotateY, transformPerspective: 1100 }}
      onPointerMove={(event) => {
        if (still || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        x.set((event.clientX - box.left) / box.width - 0.5);
        y.set((event.clientY - box.top) / box.height - 0.5);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className={`rounded-xl border border-line bg-raise p-6 transition-colors duration-300 hover:border-line-strong sm:p-8 ${className}`}
    >
      {children}
    </motion.article>
  );
}
