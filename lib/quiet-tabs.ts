import type { FocusEvent, KeyboardEvent, PointerEvent } from "react";

// Keeps the keyboard outline off a tab that was clicked with a mouse or finger. The tab
// library moves focus itself, which browsers mistake for keyboard use. This marks the
// strip while a mouse is in charge, and app/globals.css hides the outline while it's marked.
export const quietTabs = {
  onPointerDownCapture: (event: PointerEvent<HTMLElement>) => event.currentTarget.setAttribute("data-mouse", ""),
  onKeyDownCapture: (event: KeyboardEvent<HTMLElement>) => event.currentTarget.removeAttribute("data-mouse"),
  onBlurCapture: (event: FocusEvent<HTMLElement>) => {
    // Leaving the strip altogether starts afresh. Moving between its tabs doesn't.
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("data-mouse");
  },
};
