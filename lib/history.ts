import type { Turn } from "@/components/research/ask";

// Past conversations, kept only in this browser. Nothing here is sent to the server.

export type Thread = {
  id: string;
  ticker: string;
  name: string;
  updated: string; // date and time
  turns: Turn[];
};

const KEY = "niftylens.threads";
const MOST = 40;
const listeners = new Set<() => void>();

let cachedText: string | null = null;
let cached: Thread[] = [];

// The list, newest first. The same list object is returned until something changes,
// which is what React needs to know when to redraw.
export function readThreads(): Thread[] {
  try {
    const text = localStorage.getItem(KEY);
    if (text !== cachedText) {
      cachedText = text;
      cached = text ? (JSON.parse(text) as Thread[]) : [];
    }
  } catch {
    cached = []; // storage switched off, or its contents damaged
  }
  return cached;
}

export function onThreadsChange(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changed in another tab
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function write(threads: Thread[]) {
  // Browsers allow about 5 MB. If it's full, drop the oldest until it fits.
  for (let keep = threads.slice(0, MOST); ; keep = keep.slice(0, -1)) {
    try {
      localStorage.setItem(KEY, JSON.stringify(keep));
      break;
    } catch {
      if (keep.length === 0) break;
    }
  }
  listeners.forEach((listener) => listener());
}

export const saveThread = (thread: Thread) =>
  write([thread, ...readThreads().filter((other) => other.id !== thread.id)]);
export const deleteThread = (id: string) => write(readThreads().filter((thread) => thread.id !== id));
export const clearThreads = () => write([]);

// The conversation an answer belongs to.
export const threadWith = (share: string) =>
  readThreads().find((thread) => thread.turns.some((turn) => turn.share === share));

// The address that reopens a conversation.
export const threadLink = (thread: Thread) =>
  `/app/research/${encodeURIComponent(thread.ticker)}?run=${thread.turns.at(-1)?.share ?? ""}`;
