import type { Metadata } from "next";

export const metadata: Metadata = { title: "Compare" };

// Not built yet.
export default function ComparePage() {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Compare</h1>
      <p className="mt-3 text-muted">Comparing two to four companies side by side comes in stage 4 of this redesign.</p>
    </>
  );
}
