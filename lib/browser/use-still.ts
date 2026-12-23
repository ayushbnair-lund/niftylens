import { useSyncExternalStore } from "react";

// True for people who ask their device for less motion. It is false while the page
// starts up, so the first picture matches what the server sent.

const LESS = "(prefers-reduced-motion: reduce)";

export function useStill() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(LESS);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(LESS).matches,
    () => false,
  );
}
