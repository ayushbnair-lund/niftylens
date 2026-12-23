// Lets any button open the command palette. If a question is passed, the palette
// asks which company it is about.

const EVENT = "niftylens:palette";

export const openPalette = (question = "") =>
  window.dispatchEvent(new CustomEvent(EVENT, { detail: question }));

export function onOpenPalette(open: (question: string) => void) {
  const listen = (event: Event) => open((event as CustomEvent<string>).detail);
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
