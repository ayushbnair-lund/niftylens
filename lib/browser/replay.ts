import { CITATION } from "@/lib/browser/sources";
import type { Step } from "@/lib/types";

// Plays back a saved run, so visitors can watch how the agent worked without using
// the AI. The steps, results and note are the real ones. Only the pauses are made
// up, because thinking time isn't saved.

type Run = { steps: Step[]; answer: string };

// One moment of the replay: what is on screen, and for how long (in milliseconds).
export type Frame = { steps: Step[]; answer: string; wait: number };

const WORDS = 4; // written at a time

export function framesOf({ steps, answer }: Run): Frame[] {
  // The check on the numbers happens after the note is written.
  const lookups = steps.filter((step) => step.tool !== "check_numbers");
  const checks = steps.filter((step) => step.tool === "check_numbers");
  const frames: Frame[] = [{ steps: [], answer: "", wait: 900 }];
  const add = (before: Step[], step: Step, written: string) =>
    frames.push(
      { steps: [...before, { ...step, summary: undefined, ms: undefined, links: undefined, output: undefined }], answer: written, wait: 850 },
      { steps: [...before, step], answer: written, wait: 550 },
    );

  lookups.forEach((step, index) => add(lookups.slice(0, index), step, ""));
  // A source in brackets counts as one word, so half of one never shows.
  const words = answer.match(new RegExp(`${CITATION}\\s*|\\S+\\s*`, "g")) ?? [];
  for (let i = WORDS; i < words.length; i += WORDS) {
    frames.push({ steps: lookups, answer: words.slice(0, i).join(""), wait: 45 });
  }
  frames.push({ steps: lookups, answer, wait: 500 });
  checks.forEach((step, index) => add([...lookups, ...checks.slice(0, index)], step, answer));
  return frames;
}

export async function replay(run: Run, show: (steps: Step[], answer: string) => void, stopped: () => boolean) {
  for (const frame of framesOf(run)) {
    if (stopped()) return;
    show(frame.steps, frame.answer);
    await new Promise((done) => setTimeout(done, frame.wait));
  }
}
