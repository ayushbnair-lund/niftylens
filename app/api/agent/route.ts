import { isStepCount, streamText, type LanguageModel } from "ai";
import { getUser } from "@/lib/auth";
import { unmatchedCitations, unmatchedNumbers } from "@/lib/check";
import { getDb } from "@/lib/db";
import { backupModel, model } from "@/lib/model";
import { saveNote } from "@/lib/notes";
import { systemPrompt } from "@/lib/prompt";
import { RUNS_PER_DAY, cancelRun, findTodaysAnswer, finishRun, hashIp, isEvalRun, startRun } from "@/lib/runs";
import { summarize } from "@/lib/summary";
import { documentLinks } from "@/lib/documents";
import { tools } from "@/lib/tools";
import type { AgentEvent, Step } from "@/lib/types";

// Agent endpoint: POST /api/agent with { ticker, question }.
// Streams the agent's steps and note back as they happen, one JSON per line.

export const maxDuration = 120; // seconds the server may spend on one question

const MAX_STEPS = 8;
const MAX_QUESTION_LENGTH = 300;
const SECONDS_PER_MODEL = 55; // then give up and try the backup

// Google's free tier may not be used to serve people in the EEA, Switzerland or
// the UK. Vercel tells us the visitor's country. They still see saved examples.
const BLOCKED_COUNTRIES = new Set(
  ("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
    "IS LI NO CH GB").split(" "),
);

function refuse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

// Runs one model from start to finish. Throws if the model fails, or if its note
// still has numbers that no tool returned after one rewrite.
async function runModel(
  chosen: LanguageModel,
  prompt: string,
  send: (event: AgentEvent) => void,
  showData: boolean, // also send the tools' full answers, for the evals
) {
  const steps: Step[] = [];
  const startedAt = new Map<string, number>();
  const outputs: unknown[] = []; // everything the tools returned
  let answer = "";
  const abortSignal = AbortSignal.timeout(SECONDS_PER_MODEL * 1000);

  const result = streamText({
    model: chosen,
    system: systemPrompt,
    prompt,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    // On the last allowed step, it must write instead of calling more tools.
    prepareStep: ({ stepNumber }) =>
      stepNumber === MAX_STEPS - 1 ? { toolChoice: "none" } : {},
    maxOutputTokens: 6000,
    maxRetries: 2, // the free service is sometimes busy for a few seconds
    abortSignal,
    onError: () => {}, // errors are handled below
  });

  for await (const part of result.fullStream) {
    if (part.type === "tool-call") {
      answer = ""; // anything written before a tool call isn't the note
      startedAt.set(part.toolCallId, Date.now());
      const step: Step = {
        id: part.toolCallId,
        tool: part.toolName,
        input: Object.values(part.input as object).join(", "),
      };
      steps.push(step);
      send({ type: "step", step });
    } else if (part.type === "tool-result" || part.type === "tool-error") {
      const step = steps.find((s) => s.id === part.toolCallId);
      if (!step) continue;
      if (part.type === "tool-result") outputs.push(part.output);
      step.ms = Date.now() - (startedAt.get(part.toolCallId) ?? Date.now());
      step.summary =
        part.type === "tool-result" ? summarize(part.toolName, part.output) : "Failed";
      if (part.type === "tool-result") step.links = documentLinks(part.output);
      send({
        type: "result",
        id: step.id,
        summary: step.summary,
        ms: step.ms,
        links: step.links,
        ...(showData && part.type === "tool-result" ? { output: part.output } : {}),
      });
    } else if (part.type === "text-delta") {
      answer += part.text;
      send({ type: "text", text: part.text });
    } else if (part.type === "error") {
      throw part.error;
    } else if (part.type === "abort") {
      throw new Error("The model took too long.");
    }
  }

  if (!answer.trim()) throw new Error("The model returned no answer.");
  const usage = await result.totalUsage;
  let tokensIn = usage.inputTokens ?? 0;
  let tokensOut = usage.outputTokens ?? 0;

  // The safety check. It shows up in the timeline like any other step.
  // Web addresses are left out: the digits in them aren't facts.
  const source = `${prompt}\n${JSON.stringify(outputs, (key, value) => (key === "url" ? undefined : value))}`;
  const check = (attempt: number) => {
    const wrong = [...unmatchedNumbers(answer, source), ...unmatchedCitations(answer, source)];
    const step: Step = {
      id: `check-${attempt}`,
      tool: "check_numbers",
      input: "the note",
      summary: wrong.length
        ? `Not in the tool results: ${wrong.join(", ")}. Rewriting the note`
        : "Every number and document cited matches the tool results",
    };
    steps.push(step);
    send({ type: "check", step, rewrite: wrong.length > 0 });
    return wrong;
  };

  const wrong = check(1);
  if (wrong.length > 0) {
    // With no tool results there is nothing to correct the note from, so start afresh.
    if (outputs.length === 0) throw new Error("The note used numbers without looking them up.");
    const rewrite = streamText({
      model: chosen,
      system: systemPrompt,
      prompt: `${source}\n\nThe tool results are above. This is your draft:\n\n${answer}\n\nThese numbers or citations in the draft are not in the tool results: ${wrong.join("; ")}. Write the answer again. Where the tool results have the right figure, use that instead. Otherwise leave the number out, along with any claim that depends on it. Copy every other number exactly from the tool results. Reply with the answer only.`,
      maxOutputTokens: 6000,
      maxRetries: 2, // the free service is sometimes busy for a few seconds
      abortSignal,
      onError: () => {},
    });
    answer = "";
    for await (const part of rewrite.fullStream) {
      if (part.type === "text-delta") {
        answer += part.text;
        send({ type: "text", text: part.text });
      } else if (part.type === "error") {
        throw part.error;
      } else if (part.type === "abort") {
        throw new Error("The model took too long.");
      }
    }
    if (!answer.trim()) throw new Error("The model returned no answer.");
    if (check(2).length > 0) throw new Error("The note failed the number check twice.");
    const extra = await rewrite.totalUsage;
    tokensIn += extra.inputTokens ?? 0;
    tokensOut += extra.outputTokens ?? 0;
  }

  return { steps, answer: answer.trim(), tokensIn, tokensOut };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const ticker = typeof body?.ticker === "string" ? body.ticker : "";
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question) return refuse("Please type a question.", 400);
  if (question.length > MAX_QUESTION_LENGTH) {
    return refuse(`Please keep questions under ${MAX_QUESTION_LENGTH} characters.`, 400);
  }
  if (BLOCKED_COUNTRIES.has(request.headers.get("x-vercel-ip-country") ?? "")) {
    return refuse(
      "Live questions aren't available in your country, because of the terms of the free AI service this project uses. The saved example notes show what the agent does.",
      403,
    );
  }

  const [company] = await getDb()`
    select name, kind, notes from companies
    where ticker = ${ticker} and cardinality(peer_group) > 0`;
  if (!company) return refuse("That company isn't covered.", 404);

  // Reuse today's answer if there is one. It's free and doesn't use up a question.
  // The evals always need a fresh answer, and theirs aren't saved.
  const isEval = isEvalRun(request);
  const saved = isEval ? undefined : await findTodaysAnswer(ticker, question);
  let runId: string | null = null;
  if (!saved && !isEval) {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    runId = await startRun(ticker, question, hashIp(ip));
    if (!runId) {
      return refuse(
        `You've used your ${RUNS_PER_DAY} questions for today. Please come back tomorrow, or read the saved example notes.`,
        429,
      );
    }
  }

  // Signed-in visitors get every finished note saved to their account.
  const user = isEval ? null : await getUser().catch(() => null);
  const save = (id: string) =>
    user
      ? saveNote(user.id, id).then(() => true).catch(() => false)
      : Promise.resolve(false);

  // Giving the agent the basics now saves it a lookup.
  const prompt = [
    `Company: ${company.name} (${ticker})${company.kind === "lender" ? ", a bank or NBFC" : ""}`,
    `Data notes: ${company.notes.join(" ") || "none"}`,
    `Question: ${question}`,
  ].join("\n");

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: AgentEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // The visitor closed the page. Keep going, so the answer is still saved.
        }
      };

      if (saved) {
        for (const step of saved.steps) send({ type: "step", step });
        send({ type: "text", text: saved.answer });
        send({ type: "done", date: saved.date, reused: true, saved: await save(saved.id) });
      } else {
        const started = Date.now();
        try {
          const run = await runModel(model, prompt, send, isEval).catch((error) => {
            console.error("Main model failed, trying the backup:", error?.message);
            send({ type: "restart" });
            return runModel(backupModel, prompt, send, isEval);
          });
          if (runId) await finishRun(runId, { ...run, ms: Date.now() - started });
          const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
          send({ type: "done", date: today, reused: false, saved: runId ? await save(runId) : false });
        } catch (error) {
          console.error("Agent failed:", error instanceof Error ? error.message : error);
          if (runId) await cancelRun(runId).catch(() => {});
          send({
            type: "error",
            message:
              "The free AI service is busy or at its daily limit, or its note didn't pass the number check. This didn't use up one of your questions. Please try again in a few minutes.",
          });
        }
      }
      try {
        controller.close();
      } catch {
        // Already closed by the visitor leaving.
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
  });
}
