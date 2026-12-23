"use client"; // runs in the browser, because it updates live

import { ArrowUp } from "lucide-react";
import { Tabs } from "radix-ui";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { askAgent, applyEvent, fromSaved, type Turn } from "@/components/research/ask";
import { SourcesPanel } from "@/components/research/SourcesPanel";
import { TurnView } from "@/components/research/TurnView";
import { followUps } from "@/lib/browser/followups";
import { simplify } from "@/lib/format";
import type { Kind } from "@/lib/kinds";
import { saveThread, threadWith } from "@/lib/browser/history";
import { noteSources } from "@/lib/browser/sources";
import { replay } from "@/lib/browser/replay";
import type { SavedRun } from "@/lib/types";
import { quietTabs } from "@/lib/browser/quiet-tabs";

// The research screen. On a wide screen it has three panes: the company on the left,
// the conversation in the middle, and charts, peers, valuation and sources on the
// right. On smaller screens the conversation becomes the first tab.

// The first questions offered. Some need earnings calls to search, which only some
// companies have.
const ideas = (kind: Kind, hasDocuments: boolean) =>
  ({
    company: [
      "Is it expensive vs peers?",
      hasDocuments ? "How have margins changed, and what did management say about it?" : "How have growth and margins changed?",
      "What growth does today's price need?",
    ],
    bank: [
      "Is it expensive vs other banks?",
      hasDocuments ? "How are its bad loans changing?" : "How fast are its loans growing?",
      hasDocuments ? "Why did net interest margin change?" : "How has net interest margin changed?",
    ],
    nbfc: [
      "Is it expensive vs other lenders?",
      hasDocuments ? "How are its bad loans changing?" : "How much debt does it carry?",
      "How have its growth and returns changed?",
    ],
    insurer: ["Is it expensive vs other insurers?", "How have its income and claims changed?", "How profitable is it?"],
  })[kind];

// True when there is room for three panes. The same width as "xl:" in the styles.
const WIDE = "(min-width: 80rem)";
function useWide() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

const newId = () => crypto.randomUUID?.() ?? String(Date.now());

export function Workspace({
  company,
  asked,
  example,
  shared,
  run,
  live,
  profile,
  charts,
  peers,
  valuation,
}: {
  company: { ticker: string; name: string; kind: Kind; hasDocuments: boolean };
  asked: string; // a question from the web address: ?q=...
  example?: SavedRun; // this company's saved example, if it has one
  run: string; // the code in a share link: ?run=...
  shared?: SavedRun; // and the run it stands for
  live: boolean; // don't use the saved example, ask the agent
  profile: ReactNode;
  charts: ReactNode;
  peers: ReactNode;
  valuation: ReactNode;
}) {
  const { ticker, name, kind, hasDocuments } = company;
  // A question in the web address is asked straight away, unless the saved example
  // already answers it.
  const exampleFits = !live && example && asked && simplify(example.question) === simplify(asked);
  const [turns, setTurns] = useState<Turn[]>(() =>
    shared ? [fromSaved(shared, "Saved run")] : exampleFits ? [fromSaved(example, "Saved example")] : [],
  );
  const [text, setText] = useState("");
  const [tab, setTab] = useState("research");
  const [picked, setPicked] = useState<{ turn: number; index: number; at: number } | null>(null);
  const wide = useWide();
  const box = useRef<HTMLInputElement>(null);
  const threadId = useRef("");
  const started = useRef(false);
  const left = useRef(false); // true once you leave the page, to stop a replay

  const working = turns.at(-1)?.status === "working";
  const [replaying, setReplaying] = useState(false);
  const busy = working || replaying;
  const done = turns.filter((turn) => turn.status === "done");
  const shownTab = wide && tab === "research" ? "charts" : tab;
  const sourceTurn = turns[picked?.turn ?? turns.length - 1];
  const sourceCount = sourceTurn && sourceTurn.status !== "failed" ? noteSources(sourceTurn.answer, sourceTurn.steps).sources.length : 0;

  useEffect(() => {
    left.current = false;
    if (!started.current) {
      started.current = true;
      // If this browser has the whole conversation, show all of it.
      const thread = run ? threadWith(run) : undefined;
      if (thread) {
        threadId.current = thread.id;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser has it
        setTurns(thread.turns);
      } else if (asked && !shared && !exampleFits) ask(asked);
    }
    return () => {
      left.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the page opens
  }, []);

  async function ask(typed: string, before: Turn[] = turns) {
    const question = typed.trim();
    if (!question || busy) return;
    const kept = before.filter((turn) => turn.status === "done");
    let turn: Turn = { question, steps: [], answer: "", status: "working" };
    const show = (next: Turn) => {
      turn = next;
      setTurns([...kept, next]);
    };
    show(turn);
    setText("");
    setTab("research");
    setPicked(null);
    // Puts the new question at the top, so its note is read from the start.
    requestAnimationFrame(() => document.getElementById("latest")?.scrollIntoView({ block: "start" }));

    await askAgent(
      { ticker, question, after: kept.flatMap((other) => other.share ?? []) },
      (event) => show(applyEvent(turn, event)),
      (problem) => show({ ...turn, status: "failed", problem }),
    );
    if (turn.status !== "done") return;
    // Remember it in this browser, and make the address reopen it.
    threadId.current ||= newId();
    saveThread({ id: threadId.current, ticker, name, updated: new Date().toISOString(), turns: [...kept, turn] });
    if (turn.share && !left.current) window.history.replaceState(null, "", `?run=${turn.share}`);
  }

  // Shows how a finished note was made, without using the AI.
  async function watchAgain(index: number) {
    if (busy) return;
    const finished = turns[index];
    const show = (turn: Turn) => setTurns((old) => old.map((other, place) => (place === index ? turn : other)));
    setReplaying(true);
    await replay(finished, (steps, answer) => show({ ...finished, steps, answer, status: "working" }), () => left.current);
    if (!left.current) show(finished);
    setReplaying(false);
  }

  function cite(turn: number, index: number) {
    setPicked({ turn, index, at: Date.now() });
    setTab("sources");
  }

  const tabStyle =
    "shrink-0 border-b-2 border-transparent px-1 py-3 text-sm text-muted transition-colors hover:text-foreground data-[state=active]:border-accent data-[state=active]:text-foreground";
  // Hidden tabs keep their width, so the charts are ready when opened, and printed.
  const panelStyle =
    "focus:outline-none data-[state=inactive]:invisible data-[state=inactive]:absolute data-[state=inactive]:inset-x-4 data-[state=inactive]:h-0 data-[state=inactive]:overflow-hidden print:!visible print:!static print:!h-auto print:!overflow-visible print:mt-8";

  return (
    <Tabs.Root
      value={shownTab}
      onValueChange={setTab}
      className="flex flex-1 flex-col xl:grid xl:h-[calc(100dvh-3.5rem)] xl:flex-none xl:grid-cols-[15rem_minmax(0,1fr)_25rem] xl:grid-rows-[auto_minmax(0,1fr)] print:!block print:!h-auto"
    >
      <div className="border-b border-line px-4 py-4 sm:px-6 xl:row-span-2 xl:min-h-0 xl:overflow-y-auto xl:border-b-0 xl:border-r xl:px-5 xl:py-6 print:border-0 print:px-0">
        {profile}
      </div>

      <Tabs.List {...quietTabs}
        aria-label="Research"
        className="sticky top-14 z-10 flex gap-3 overflow-x-auto sm:gap-5 border-b border-line bg-background px-4 sm:px-6 xl:static xl:col-start-3 xl:row-start-1 xl:border-l xl:px-5 print:hidden"
      >
        <Tabs.Trigger value="research" className={`${tabStyle} xl:hidden`}>Research</Tabs.Trigger>
        <Tabs.Trigger value="charts" className={tabStyle}>Charts</Tabs.Trigger>
        <Tabs.Trigger value="peers" className={tabStyle}>Peers</Tabs.Trigger>
        <Tabs.Trigger value="valuation" className={tabStyle}>Valuation</Tabs.Trigger>
        <Tabs.Trigger value="sources" className={tabStyle}>
          Sources{sourceCount > 0 && <span className="ml-1.5 font-mono text-xs text-faint">{sourceCount}</span>}
        </Tabs.Trigger>
      </Tabs.List>

      <section
        aria-label="Conversation"
        className={`min-h-0 flex-1 flex-col xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:flex ${tab === "research" ? "flex" : "hidden print:flex"}`}
      >
        <div className="flex-1 px-4 pt-6 sm:px-6 xl:min-h-0 xl:overflow-y-auto xl:px-8 print:!overflow-visible print:px-0">
          <div className="mx-auto max-w-3xl">
            {turns.length === 0 && (
              <div className="py-6 xl:py-[12vh] print:hidden">
                <h2 className="font-display text-3xl font-bold tracking-tight">Ask about {name}</h2>
                <p className="mt-3 max-w-[52ch] text-muted">
                  The agent picks what to look up, reads the figures{hasDocuments && " and company documents"}, and writes a short note with a source for each number.
                </p>
                <ul className="mt-6 space-y-2">
                  {ideas(kind, hasDocuments).map((idea) => (
                    <li key={idea}>
                      <button type="button" onClick={() => ask(idea)} className="w-full rounded-xl border border-line bg-raise px-4 py-3 text-left transition-colors hover:border-line-strong hover:bg-surface">
                        {idea}
                      </button>
                    </li>
                  ))}
                </ul>
                {example && (
                  <p className="mt-6 text-sm text-muted">
                    Or read a saved run:{" "}
                    <button type="button" onClick={() => setTurns([fromSaved(example, "Saved example")])} className="text-left text-foreground underline underline-offset-4 transition-colors hover:text-accent">
                      {example.question}
                    </button>
                  </p>
                )}
              </div>
            )}

            {turns.map((turn, index) => {
              const last = index === turns.length - 1;
              return (
                <div
                  key={index}
                  id={last ? "latest" : undefined}
                  className={`scroll-mt-32 pb-10 xl:scroll-mt-6 ${last && index > 0 ? "xl:min-h-[calc(100dvh-14rem)]" : ""} ${index > 0 ? "border-t border-line pt-8" : ""}`}
                >
                  <TurnView
                    ticker={ticker}
                    turn={turn}
                    onCite={(source) => cite(index, source)}
                    onReplay={() => watchAgain(index)}
                    onRetry={() => ask(turn.question, turns.slice(0, index))}
                  />
                  {last && turn.status === "done" && (
                    <div className="mt-8 print:hidden">
                      <h3 className="text-sm text-muted">Ask next</h3>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {followUps(done, kind, hasDocuments).map((idea) => (
                          <li key={idea}>
                            <button type="button" disabled={busy} onClick={() => ask(idea)} className="rounded-2xl border border-line-strong px-3.5 py-1.5 text-left text-sm transition-colors hover:border-faint hover:bg-surface disabled:opacity-50">
                              {idea}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) box.current?.focus();
            else ask(text);
          }}
          className="sticky bottom-14 bg-background px-4 pb-3 pt-2 sm:px-6 md:bottom-0 xl:static xl:px-8 print:hidden"
        >
          <div className="mx-auto max-w-3xl">
            <div className="flex items-center gap-2 rounded-full border border-line-strong bg-surface p-1.5 pl-5 transition-colors focus-within:border-accent">
              <input
                ref={box}
                aria-label="Your question"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={300}
                placeholder={turns.length > 0 ? "Ask a follow-up…" : `Ask about ${name}…`}
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent py-1.5 text-base placeholder:text-faint focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Ask"
                disabled={busy}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-black transition hover:brightness-110 active:scale-95 disabled:bg-surface-2 disabled:text-faint"
              >
                <ArrowUp aria-hidden="true" strokeWidth={2.25} className="size-5" />
              </button>
            </div>
            <p className="mt-2 text-pretty text-center text-[11px] leading-4 text-faint">
              Educational project. Not investment advice. Questions go to Google&apos;s Gemini, so leave out personal details.
            </p>
          </div>
        </form>
      </section>

      <div
        className={`relative min-h-0 px-4 py-6 sm:px-6 xl:col-start-3 xl:row-start-2 xl:block xl:overflow-y-auto xl:border-l xl:border-line xl:px-5 print:!block print:!overflow-visible print:px-0 ${
          tab === "research" ? "max-xl:pointer-events-none max-xl:invisible max-xl:absolute max-xl:inset-x-0 max-xl:h-0 max-xl:overflow-hidden max-xl:!p-0 print:!visible print:!static print:!h-auto" : "flex-1"
        }`}
      >
        <Tabs.Content forceMount value="charts" className={panelStyle}>{charts}</Tabs.Content>
        <Tabs.Content forceMount value="peers" className={panelStyle}>{peers}</Tabs.Content>
        <Tabs.Content forceMount value="valuation" className={panelStyle}>{valuation}</Tabs.Content>
        <Tabs.Content value="sources" className="focus:outline-none print:hidden">
          <SourcesPanel answer={sourceTurn?.answer ?? ""} steps={sourceTurn?.steps ?? []} picked={picked} />
        </Tabs.Content>
      </div>
      <p className="mt-8 hidden text-xs text-muted print:block">Educational project. Not investment advice.</p>
    </Tabs.Root>
  );
}
