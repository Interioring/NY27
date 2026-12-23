import { describe, expect, it } from "vitest";
import { EARLIER_STYLES, FILM_STYLES, type FilmStyleId } from "../shared/filmStyles.ts";
import { hexRgb, paletteOf } from "../src/midnight/palettes.ts";
import { pageTheme } from "../src/lib/pageTheme.ts";

// The maker and the send screens wear the chosen film's colours (the user's request, 15 Dec 2026:
// the maker's form panel "should also change according to film"). Every token is checked here for
// every film a greeting can be in (the twenty-three offered and the retired ones), the way the page paints them.

type Rgb = readonly [number, number, number];

const lum = ([r, g, b]: Rgb) => {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const ratio = (a: Rgb, b: Rgb) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const blend = (a: Rgb, share: number, b: Rgb): Rgb => [0, 1, 2].map((i) => a[i] * share + b[i] * (1 - share)) as unknown as Rgb;

/** A token's colour: a hex, or the one form of `color-mix(in srgb, #a p%, #b)` the theme writes. */
function colour(value: string): Rgb {
  const mixed = /^color-mix\(in srgb, (#[0-9a-f]{6}) (\d+)%, (#[0-9a-f]{6})\)$/i.exec(value);
  if (mixed) return blend(hexRgb(mixed[1]), Number(mixed[2]) / 100, hexRgb(mixed[3]));
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`not a colour: ${value}`);
  return hexRgb(value);
}

const TOKENS = [
  "--color-night-950",
  "--color-night-900",
  "--color-night-800",
  "--color-night-700",
  "--color-night-500",
  "--color-starlight",
  "--color-ink",
  "--color-ink-dim",
  "--color-ink-faint",
  "--color-gold",
  "--star-ring",
] as const;

const themed: { id: FilmStyleId }[] = [...FILM_STYLES, ...EARLIER_STYLES].filter((f) => f.id !== "mandala");
const tokensOf = (id: FilmStyleId) => pageTheme(id) as unknown as Record<(typeof TOKENS)[number], string>;

describe("a page in a film's colours", () => {
  it("leaves the mandala on the site's own colours", () => {
    expect(pageTheme("mandala")).toBeUndefined();
  });

  it("gives each of the other films every token, as a colour", () => {
    expect(themed).toHaveLength(29);
    for (const f of themed) {
      const t = tokensOf(f.id);
      for (const name of TOKENS) expect(() => colour(t[name]), `${f.id} ${name}`).not.toThrow();
    }
  });

  it("takes the film's own sky, ink and lit colour (a paper film's light words for the page, not its dark ink)", () => {
    for (const f of themed) {
      const t = tokensOf(f.id);
      const p = paletteOf(f.id);
      const w = p.page ?? p;
      expect([t["--color-night-950"], t["--color-night-900"], t["--color-night-800"], t["--color-night-700"]]).toEqual(p.sky);
      expect(t["--color-starlight"]).toBe(w.ink);
      expect(t["--color-ink"]).toBe(w.ink);
      expect(t["--color-ink-dim"]).toBe(w.inkDim);
      expect(t["--color-gold"]).toBe(w.name);
      expect(t["--star-ring"]).toBe(w.name);
    }
    expect(paletteOf("sketch").page).toBeTruthy();
  });

  it("keeps the form panel readable: its text, numerals and buttons, 4.5:1 or better", () => {
    for (const f of themed) {
      const t = tokensOf(f.id);
      // the card is night-900 at 91%, over the brightest sky it can sit on (the foot)
      const card = blend(colour(t["--color-night-900"]), 0.91, colour(t["--color-night-700"]));
      for (const name of ["--color-starlight", "--color-ink", "--color-ink-dim", "--color-ink-faint", "--color-gold"] as const) {
        expect(ratio(colour(t[name]), card), `${f.id} ${name} on the card`).toBeGreaterThanOrEqual(4.5);
      }
      const ink = colour(t["--color-night-950"]);
      expect(ratio(ink, colour(t["--color-gold"])), `${f.id} the gold button's words`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(ink, colour(t["--color-starlight"])), `${f.id} the chosen chip's words`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the small print readable on the sky's foot, where the footer sits (Sky Lanterns has the brightest)", () => {
    for (const f of themed) {
      const t = tokensOf(f.id);
      const foot = colour(t["--color-night-700"]);
      for (const name of ["--color-starlight", "--color-ink-dim", "--color-ink-faint"] as const) {
        expect(ratio(colour(t[name]), foot), `${f.id} ${name} on the foot`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps an open list readable: its entries on its plate, and on the one in hand", () => {
    for (const f of themed) {
      const t = tokensOf(f.id);
      // as .pick-list and .pick-row.is-active paint them (src/styles.css)
      const plate = blend(colour(t["--color-night-800"]), 0.82, colour(t["--color-night-700"]));
      const inHand = blend(colour(t["--color-gold"]), 0.15, plate);
      for (const name of ["--color-ink", "--color-ink-dim"] as const) expect(ratio(colour(t[name]), plate), `${f.id} ${name} on the list`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(colour(t["--color-starlight"]), inHand), `${f.id} the entry in hand`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the small print dimmer than the caption, so the page still has an order", () => {
    for (const f of themed) {
      const t = tokensOf(f.id);
      expect(lum(colour(t["--color-ink-faint"])), f.id).toBeLessThan(lum(colour(t["--color-ink-dim"])));
      expect(lum(colour(t["--color-ink-dim"])), f.id).toBeLessThan(lum(colour(t["--color-ink"])));
    }
  });
});
