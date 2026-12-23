// How each company's line is drawn: a colour and a dash pattern, so they can be told
// apart without relying on colour. The order never changes.
export const LINES = [
  { colour: "var(--chart)", dash: undefined },
  { colour: "var(--foreground)", dash: undefined },
  { colour: "#9b9685", dash: "7 4" },
  { colour: "#fff0b8", dash: "2 4" },
];
export const MOST = LINES.length;
