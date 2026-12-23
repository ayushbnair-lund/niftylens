import { getDb } from "@/lib/db";
import type { SavedRun } from "@/lib/types";

// The notes each signed-in visitor has asked for. Every query includes the
// person's id, so nobody can open or delete someone else's.

export async function saveNote(userId: string, runId: string) {
  await getDb()`
    insert into saved_notes (user_id, run_id) values (${userId}, ${runId})
    on conflict (user_id, run_id) do update set created_at = now()`;
}

export type NoteLink = { id: string; ticker: string; name: string; question: string; date: string };

export async function getNotes(userId: string) {
  const rows = await getDb()`
    select r.id::text as id, r.ticker, c.name, r.question,
           (r.created_at at time zone 'Asia/Kolkata')::date::text as date
    from saved_notes n join agent_runs r on r.id = n.run_id join companies c using (ticker)
    where n.user_id = ${userId} order by n.created_at desc`;
  return rows as NoteLink[];
}

export async function getNote(userId: string, runId: string) {
  if (!/^\d{1,18}$/.test(runId)) return undefined;
  const [row] = await getDb()`
    select r.ticker, c.name, r.question, r.steps, r.answer,
           (r.created_at at time zone 'Asia/Kolkata')::date::text as date
    from saved_notes n join agent_runs r on r.id = n.run_id join companies c using (ticker)
    where n.user_id = ${userId} and r.id = ${runId}`;
  return row as (SavedRun & { ticker: string; name: string }) | undefined;
}

export async function deleteNote(userId: string, runId: string) {
  if (!/^\d{1,18}$/.test(runId)) return;
  await getDb()`delete from saved_notes where user_id = ${userId} and run_id = ${runId}`;
}
