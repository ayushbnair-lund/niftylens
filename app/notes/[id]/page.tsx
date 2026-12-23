import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PrintButton } from "@/components/PrintButton";
import { Note } from "@/components/Note";
import { Timeline } from "@/components/Timeline";
import { getUser } from "@/lib/auth";
import { niceDate } from "@/lib/format";
import { getNote } from "@/lib/notes";

export const metadata: Metadata = { title: "Saved note | NiftyLens" };

async function SavedNote({ id }: { id: string }) {
  const user = await getUser();
  if (!user) redirect("/account");
  const note = await getNote(user.id, id);
  if (!note) return <p>That note isn&apos;t in your account.</p>;
  return (
    <>
      <p className="font-mono text-sm text-muted">
        <Link href={`/research/${encodeURIComponent(note.ticker)}`} className="underline hover:text-foreground">
          {note.name}
        </Link>
        , written {niceDate(note.date)}
      </p>
      <h1 className="mt-1 text-2xl font-semibold">{note.question}</h1>
      <Timeline steps={note.steps} />
      <Note run={note} />
      <PrintButton />
    </>
  );
}

// One saved note ("/notes/123").
export default function SavedNotePage({ params }: PageProps<"/notes/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading...</p>}>
      {params.then(({ id }) => (
        <SavedNote id={id} />
      ))}
    </Suspense>
  );
}
