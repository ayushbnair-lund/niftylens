import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { AccountButtons } from "@/components/AccountForm";
import { getUser } from "@/lib/auth";
import { deleteNote, getNotes } from "@/lib/notes";

export const metadata: Metadata = { title: "My notes | NiftyLens" };

// Runs on the server when someone presses Remove.
async function remove(form: FormData) {
  "use server";
  const user = await getUser();
  if (user) await deleteNote(user.id, String(form.get("id")));
  revalidatePath("/notes");
}

async function Notes() {
  const user = await getUser();
  if (!user) redirect("/account");
  const notes = await getNotes(user.id);
  return (
    <>
      <p className="mt-3 text-muted">Signed in as {user.name}.</p>
      {notes.length === 0 && (
        <p className="mt-8">
          Nothing here yet.{" "}
          <Link href="/" className="text-accent underline">
            Pick a company and ask a question
          </Link>
          . The note will be saved here.
        </p>
      )}
      <ul className="mt-8 space-y-2">
        {notes.map((note) => (
          <li key={note.id} className="flex items-stretch border border-line hover:border-accent">
            <Link href={`/notes/${note.id}`} className="min-w-0 flex-1 px-4 py-3">
              {note.question}
              <span className="block text-sm text-muted">
                {note.name}, {note.date}
              </span>
            </Link>
            <form action={remove} className="flex">
              <input type="hidden" name="id" value={note.id} />
              <button type="submit" aria-label={`Remove: ${note.question}`} className="px-4 text-sm text-muted hover:text-foreground">
                Remove
              </button>
            </form>
          </li>
        ))}
      </ul>
      <AccountButtons />
    </>
  );
}

// The notes saved to your account ("/notes").
export default function NotesPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">My notes</h1>
      <Suspense fallback={<p className="mt-3 text-muted">Loading...</p>}>
        <Notes />
      </Suspense>
    </>
  );
}
