import type { Metadata } from "next";
import { HistoryList } from "@/components/history/HistoryList";

export const metadata: Metadata = { title: "History" };

// Past conversations ("/app/history"). They live in the visitor's own browser.
export default function HistoryPage() {
  return (
    <div className="max-w-4xl">
      <h1 className="text-3xl sm:text-4xl">History</h1>
      <HistoryList />
    </div>
  );
}
