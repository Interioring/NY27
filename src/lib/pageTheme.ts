import type { CSSProperties } from "react";
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { paletteOf } from "../midnight/palettes.ts";

const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${a} ${percent}%, ${b})`;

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
  return {
    "--color-night-950": top,
    "--color-night-900": high,
    "--color-night-800": low,
    "--color-night-700": foot,
    "--color-night-500": mix(foot, 65, p.inkDim),
    "--color-starlight": p.ink,
    "--color-ink": p.ink,
    "--color-ink-dim": p.inkDim,
    // 90% inkDim: the small print sits on the sky's foot, and Sky Lanterns' is the brightest (4.6:1; 80% gave 3.8)
    "--color-ink-faint": mix(p.inkDim, 90, low),
    "--color-gold": p.name,
    "--star-ring": p.name,
  } as CSSProperties;
}
