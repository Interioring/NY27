import { useLayoutEffect } from "react";

/** Is there something under this touch that scrolls by itself (a long message, the actions on a very short screen)? */
function scrollsItself(from: EventTarget | null): boolean {
  for (let el = from instanceof Element ? from : null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
  }
  return false;
}

/**
 * A page that is one screen and never moves (the greeting). On an iPhone even a page with nothing to
 * scroll can be dragged and springs back, which pulled the buttons off the film and showed a dark strip
 * under it (the user's recording, 29 Dec 2026). Pinching to zoom, and moving about once zoomed, still work.
 */
export function usePageStill() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("page-still");
    const hold = (e: TouchEvent) => {
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
      if (e.touches.length > 1 || zoomed || !e.cancelable || scrollsItself(e.target)) return;
      e.preventDefault();
    };
    document.addEventListener("touchmove", hold, { passive: false });
    return () => {
      root.classList.remove("page-still");
      document.removeEventListener("touchmove", hold);
    };
  }, []);
}
