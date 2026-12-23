"use client"; // opens the browser's print window, which can save a PDF

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="mt-6 rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-faint print:hidden"
    >
      Download as PDF
    </button>
  );
}
