// How each company's line is drawn: a colour and a dash pattern, so they can be told
// apart without relying on colour. The order never changes.
export const LINES = [
  { colour: "var(--chart)", dash: undefined },
  { colour: "var(--foreground)", dash: undefined },
  { colour: "#8f96a1", dash: "7 4" },
  { colour: "#ffb594", dash: "2 4" },
];
export const MOST = LINES.length;
