"use client"; // opens the browser's print window, which can save a PDF

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="mt-6 border border-line px-4 py-2 text-sm hover:border-accent print:hidden"
    >
      Download as PDF
    </button>
  );
}
