// The safety check on every finished note: each number in it must appear in the
// tool results. The AI is told never to make up a number, but it sometimes does,
// so this is checked by code before a note counts as finished.

const NUMBER = /(₹\s?)?(\d[\d,]*(?:\.\d+)?)(\s?(?:%|x\b|crore|per ?cent|times))?/gi;

// Every number in a text. Signs are ignored: "-4.2%" and "fell 4.2%" both give 4.2.
function numbersIn(text: string) {
  return [...text.matchAll(NUMBER)].map(([, rupee, digits, unit]) => ({
    value: Number(digits.replaceAll(",", "")),
    text: digits,
    isFigure: Boolean(rupee || unit),
  }));
}

// The numbers in a note that aren't in the source text, as written.
// Small whole numbers with no unit ("4 years", "2 reasons") are ordinary words.
export function unmatchedNumbers(note: string, source: string) {
  const known = new Set(numbersIn(source).map((n) => n.value));
  const unmatched = numbersIn(note).filter(
    (n) => !known.has(n.value) && (n.isFigure || n.value > 12 || !Number.isInteger(n.value)),
  );
  return [...new Set(unmatched.map((n) => n.text))];
}

// Every document a note cites must be one the search returned, page included.
// A citation reads "(Source: Earnings call, November 2026, page 5)".
export function unmatchedCitations(note: string, source: string) {
  const cited = [...note.matchAll(/(?:Earnings call, [A-Z][a-z]+ \d{4}|Annual report FY\d{4})(?:, pages? \d+)?/g)];
  return [...new Set(cited.map((c) => c[0]))].filter(
    (c) => !new RegExp(`${c}(?!\\d)`).test(source) || !/page \d/.test(c),
  );
}
