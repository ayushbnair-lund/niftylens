import type { Step } from "@/lib/types";

// Plays back a saved run step by step, so visitors can watch how the agent worked
// without using the AI. The steps and results are the real ones. Only the pauses
// are made up, because thinking time isn't saved.

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function replay(
  run: { steps: Step[]; answer: string },
  show: (steps: Step[], answer: string) => void,
  stopped: () => boolean,
) {
  show([], "");
  await wait(1100);
  for (let i = 0; i < run.steps.length; i++) {
    if (stopped()) return;
    const step = run.steps[i];
    show([...run.steps.slice(0, i), { ...step, summary: undefined, ms: undefined, links: undefined }], "");
    await wait(900);
    if (stopped()) return;
    show(run.steps.slice(0, i + 1), "");
    await wait(600);
  }
  const words = run.answer.split(/(?<=\s)/);
  for (let i = 0; i < words.length; i += 5) {
    if (stopped()) return;
    show(run.steps, words.slice(0, i).join(""));
    await wait(30);
  }
  show(run.steps, run.answer);
}
