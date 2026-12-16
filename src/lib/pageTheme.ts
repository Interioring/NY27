import type { CSSProperties } from "react";
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { paletteOf } from "../midnight/palettes.ts";

const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${a} ${percent}%, ${b})`;

/**
 * A page dressed in a film style's colours (the send screens): the site's colour tokens
 * swapped for that style's palette, so every utility under it follows. The mandala's
 * colours are the site's own, so it changes nothing.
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
    "--color-ink-faint": mix(p.inkDim, 80, low),
    "--color-gold": p.name,
  } as CSSProperties;
}
