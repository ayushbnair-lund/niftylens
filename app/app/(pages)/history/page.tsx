import type { Metadata } from "next";

export const metadata: Metadata = { title: "History" };

// Not built yet.
export default function HistoryPage() {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">History</h1>
      <p className="mt-3 text-muted">Your past questions will be listed here from stage 4 of this redesign.</p>
    </>
  );
}
