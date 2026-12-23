import { createHmac, timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/data/db";
import { simplify } from "@/lib/format";
import type { SavedRun, Step } from "@/lib/types";

// Reads and writes the agent_runs table: daily limits, reused answers, examples.

export const RUNS_PER_DAY = 10; // new questions per visitor per day

// Scrambles the IP address, so we can count visits without storing who visited.
export function hashIp(ip: string) {
  return createHmac("sha256", process.env.DATABASE_URL ?? "").update(ip).digest("hex");
}

// The evals ask many questions, so they skip the daily limit. They prove who they
// are with a code made from the database password, which only we have.
export function isEvalRun(request: Request) {
  const given = Buffer.from(request.headers.get("x-eval-key") ?? "");
  const password = decodeURIComponent(new URL(process.env.DATABASE_URL ?? "").password);
  const expected = Buffer.from(createHmac("sha256", password).update("evals").digest("hex"));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// The code in a share link: the run's number and a signature. Without the signature,
// anyone could read other people's questions by trying numbers.
const signature = (id: string) =>
  createHmac("sha256", process.env.DATABASE_URL ?? "").update(`share:${id}`).digest("hex").slice(0, 20);
export const shareCode = (id: string) => `${id}-${signature(id)}`;

function idFromCode(code: string) {
  const [id, given = ""] = code.split("-");
  const expected = Buffer.from(signature(id));
  const signed = Buffer.from(given);
  return /^\d{1,18}$/.test(id) && signed.length === expected.length && timingSafeEqual(signed, expected) ? id : null;
}

// What every query below reads. The date is the day in India.
type Row = SavedRun & { id: string };
const finish = ({ id, ...run }: Row): SavedRun => ({ ...run, ms: run.ms ?? undefined, share: shareCode(id) });

// A run someone shared, or an earlier one in the same conversation.
export async function getSharedRun(ticker: string, code: string) {
  const id = idFromCode(code);
  if (!id) return undefined;
  const [run] = await getDb()`
    select id::text as id, question, steps, answer, latency_ms as ms,
           (created_at at time zone 'Asia/Kolkata')::date::text as date
    from agent_runs where id = ${id} and ticker = ${ticker} and answer is not null`;
  return run && finish(run as Row);
}

// An answer to the same question about the same company, from today (India time).
export async function findTodaysAnswer(ticker: string, question: string) {
  const [run] = await getDb()`
    select id::text as id, question, steps, answer, latency_ms as ms,
           (created_at at time zone 'Asia/Kolkata')::date::text as date
    from agent_runs
    where ticker = ${ticker} and answer is not null and follows is null
      and trim(regexp_replace(lower(question), '[^a-z0-9]+', ' ', 'g')) = ${simplify(question)}
      and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
    order by created_at desc limit 1`;
  return run && finish(run as Row);
}

// Reserves one of today's questions. Returns null if the visitor has none left.
// It is saved before the agent starts, so opening many tabs can't beat the limit.
export async function startRun(ticker: string, question: string, ipHash: string, follows?: string) {
  const sql = getDb();
  const [{ id }] = await sql`
    insert into agent_runs (ticker, question, ip_hash, follows)
    values (${ticker}, ${question}, ${ipHash}, ${follows ? idFromCode(follows) : null}) returning id`;
  const [{ used }] = await sql`
    select count(*)::int as used from agent_runs
    where ip_hash = ${ipHash}
      and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`;
  if (used <= RUNS_PER_DAY) return id as string;
  await cancelRun(id);
  return null;
}

// Gives the question back when the agent failed. That isn't the visitor's fault.
export async function cancelRun(id: string) {
  await getDb()`delete from agent_runs where id = ${id}`;
}

export async function finishRun(
  id: string,
  run: { steps: Step[]; answer: string; tokensIn: number; tokensOut: number; ms: number },
) {
  await getDb()`
    update agent_runs set steps = ${JSON.stringify(run.steps)}::jsonb, answer = ${run.answer},
      tokens_in = ${run.tokensIn}, tokens_out = ${run.tokensOut}, latency_ms = ${run.ms}
    where id = ${id}`;
}

// The saved example note for a company, if it has one. If a question is given, a
// note that answers it comes first.
export async function getExample(ticker: string, question = "") {
  const [run] = await getDb()`
    select id::text as id, question, steps, answer, latency_ms as ms,
           (created_at at time zone 'Asia/Kolkata')::date::text as date
    from agent_runs where ticker = ${ticker} and is_example
    order by trim(regexp_replace(lower(question), '[^a-z0-9]+', ' ', 'g')) = ${simplify(question)} desc,
      created_at desc limit 1`;
  return run && finish(run as Row);
}
