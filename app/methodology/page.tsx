// The topics this page will explain.
const sections = ["Architecture", "Formulas", "Data sources", "Limitations"];

// "How it works" page ("/methodology").
export default function MethodologyPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Methodology</h1>
      <ul className="mt-8 space-y-2">
        {sections.map((section) => (
          <li key={section} className="border border-line px-4 py-3">
            {section} <span className="text-muted">(not written yet)</span>
          </li>
        ))}
      </ul>
    </>
  );
}
