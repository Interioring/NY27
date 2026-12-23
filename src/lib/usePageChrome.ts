import { useLayoutEffect } from "react";
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { pageTheme } from "./pageTheme.ts";

/**
 * The parts of the window that lie outside the page's own root take the film's colours too (the
 * user's request, 22 Dec 2026: "everything should be according to the theme selected"): the page's
 * scrollbar, the ground behind it and past its ends, and the bar round the page on a phone. Null
 * (an old Diwali greeting, a page with no film) and the mandala leave the site's own.
 */
export function usePageChrome(style: FilmStyleId | null) {
  useLayoutEffect(() => {
    const tokens = style ? (pageTheme(style) as Record<string, string> | undefined) : undefined;
    if (!tokens) return;
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const before = meta?.getAttribute("content") ?? null;
    const ground = tokens["--color-night-950"]!;
    root.style.backgroundColor = ground;
    document.body.style.backgroundColor = ground;
    root.style.scrollbarColor = `color-mix(in srgb, ${tokens["--color-gold"]} 45%, ${ground}) ${ground}`;
    meta?.setAttribute("content", ground);
    return () => {
      root.style.backgroundColor = "";
      document.body.style.backgroundColor = "";
      root.style.scrollbarColor = "";
      if (before !== null) meta?.setAttribute("content", before);
    };
  }, [style]);
}
