import type { CSSProperties } from "react";
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { paletteOf } from "../midnight/palettes.ts";

const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${a} ${percent}%, ${b})`;

/** A film's own sky as a page background: the canvas's four stops (renderer.ts, buildSky), for the moments before the film can be drawn. */
export function filmSky(style: FilmStyleId): string {
  const [top, high, low, foot] = paletteOf(style).sky;
  return `linear-gradient(to bottom, ${top}, ${high} 45%, ${low} 80%, ${foot})`;
}

/**
 * A page dressed in a film style's colours (the maker and the send screens): the site's colour
 * tokens swapped for that style's palette, so every utility under it follows. The mandala's
 * colours are the site's own, so it changes nothing. Put the class `style-themed` on the same
 * element: it registers these tokens as colours, so a change of film fades (src/styles.css).
 */
export function pageTheme(style: FilmStyleId): CSSProperties | undefined {
  if (style === "mandala") return undefined;
  const p = paletteOf(style);
  const [top, high, low, foot] = p.sky;
  // a light film's words are dark ink for its own paper: the page round it keeps its dark sky and light words
  const words = p.page ?? p;
  return {
    "--color-night-950": top,
    "--color-night-900": high,
    "--color-night-800": low,
    "--color-night-700": foot,
    "--color-night-500": mix(foot, 65, words.inkDim),
    "--color-starlight": words.ink,
    "--color-ink": words.ink,
    "--color-ink-dim": words.inkDim,
    // 90% inkDim: the small print sits on the sky's foot, and Sky Lanterns' is the brightest (4.6:1; 80% gave 3.8)
    "--color-ink-faint": mix(words.inkDim, 90, low),
    "--color-gold": words.name,
    "--star-ring": words.name,
  } as CSSProperties;
}
