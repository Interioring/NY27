import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILM_STYLE,
  EARLIER_STYLES,
  FILMS,
  FILM_GROUP_NAMES,
  FILM_STYLES,
  NUMBERS_LOOK,
  NUMBERS_STYLE,
  PERSONAL_LOOK,
  PERSONAL_STYLE,
  RETIRED_FILMS,
  filmEntry,
  filmScene,
  filmStyleLine,
  filmStyleLook,
  filmStyleOf,
  isFilmStyleId,
  isFilmStyleLook,
  isOfferedFilm,
  isRoomId,
  keptLook,
  offeredFilm,
  studioFilm,
} from "../shared/filmStyles.ts";
import { MIDNIGHT_LOOK, isMidnightLook, validateGreetingInput } from "../shared/greeting.ts";
import { CHAMP, FILM_STYLE_SCENES, GOLD, LOGO_IN, PALE, fireworksFrom } from "../src/midnight/styles.ts";
import { FILM_PALETTES, hexRgb, isNightBlue, makeTint, paletteOf } from "../src/midnight/palettes.ts";
import { drawAmbience, isNightLook, nightLook, nightStyleOf } from "../src/midnight/ambience.ts";
import { DURATION, MIDNIGHT, T } from "../src/midnight/timeline.ts";
import { STYLE_SCORES } from "../src/midnight/styleScores.ts";

/** Every film a greeting can carry: the twenty-four rooms and the ten celebrations, offered or retired. */
const ALL = [...FILM_STYLES, ...EARLIER_STYLES];

describe("the business film styles", () => {
  it("are the ten rooms the user approved, the six project films, Interioring's own three, the four trend films and the numbers film last, the travertine threshold first chosen", () => {
    expect(FILM_STYLES.map((s) => s.name)).toEqual([
      "Drawing Set",
      "Travertine Threshold",
      "Pendant Hour",
      "Lime Plaster",
      "Brass Inlay",
      "Courtyard Light",
      "Material Board",
      "Candlelit Table",
      "Fluted Reveal",
      "Twelve Steps",
      "Concept Sketch",
      "Floor Plan",
      "Colour of the Year",
      "The Model",
      "Lit Shelf",
      "Before & After",
      "2027 mm",
      "Modular Kitchen",
      "Handover Day",
      "Six, Seven",
      "A Year in Rooms",
      "Colour Drench",
      "Mix & Match",
      "The Full House",
    ]);
    expect(DEFAULT_FILM_STYLE).toBe("threshold");
  });

  it("are offered as twenty-seven films: the six project films in the places of the six they replaced, then Interioring's own three and the four trend films", () => {
    // the user's choice, 21 Dec 2026: "5,8,11,16,19,20 in place of these films implement the new 6 films"
    expect(FILMS.map((f) => f.name)).toEqual([
      "Drawing Set",
      "Travertine Threshold",
      "Pendant Hour",
      "Lime Plaster",
      "Concept Sketch",
      "Courtyard Light",
      "Material Board",
      "Floor Plan",
      "Fluted Reveal",
      "Twelve Steps",
      "Colour of the Year",
      "Champagne Toast",
      "Golden Doors",
      "City Windows",
      "Sky Lanterns",
      "The Model",
      "Firework Crown",
      "Calendar Flip",
      "Lit Shelf",
      "Before & After",
      // the user's request, 23 Dec 2026: three films of our own, added after the twenty
      "2027 mm",
      "Modular Kitchen",
      "Handover Day",
      // the user's request, 29 Dec 2026: four trend films
      "A Year in Rooms",
      "Colour Drench",
      "Mix & Match",
      "Six, Seven",
    ]);
    expect(EARLIER_STYLES.map((s) => s.name)).toEqual([
      "Midnight Mandala",
      "Champagne Toast",
      "Golden Doors",
      "City Windows",
      "Sky Lanterns",
      "Constellation",
      "Firework Crown",
      "Calendar Flip",
      "Gift Unwrap",
      "Moon Arch",
    ]);
    expect(new Set(FILMS.map((f) => f.id)).size).toBe(27);
    expect(new Set(FILMS.map((f) => f.name)).size).toBe(27);
    for (const f of FILMS) {
      expect(isFilmStyleId(f.id), f.id).toBe(true);
      expect(f.group, f.id).toBe(isRoomId(f.id) ? "rooms" : "celebrations");
      expect(FILM_GROUP_NAMES[f.group]).toBeTruthy();
      expect(filmEntry(f.id)).toBe(f);
    }
    expect(filmEntry("bogus" as never).id).toBe("mandala");
  });

  it("retire the six they replaced: still playable, no longer offered, and a draft in one opens on the film in its place", () => {
    const before: string[] = [...FILM_STYLES.slice(0, 10), ...EARLIER_STYLES].map((s) => s.id);
    expect(Object.keys(RETIRED_FILMS).sort()).toEqual(["gift", "inlay", "mandala", "moon", "stars", "table"]);
    for (const [old, now] of Object.entries(RETIRED_FILMS)) {
      // the new film stands where the old one stood
      expect(FILMS.findIndex((f) => f.id === now), old).toBe(before.indexOf(old));
      expect(isOfferedFilm(old), old).toBe(false);
      expect(isOfferedFilm(now), now).toBe(true);
      expect(offeredFilm(old, "drawing"), old).toBe(now);
      // a greeting made in it keeps its film and its words
      expect(isFilmStyleId(old), old).toBe(true);
      expect(keptLook(filmStyleLook(old as never)), old).toBe(filmStyleLook(old as never));
      expect(filmEntry(old as never).id, old).toBe(old);
    }
    for (const f of FILMS) expect(offeredFilm(f.id, "drawing"), f.id).toBe(f.id);
    for (const id of ["bogus", "", null, undefined, 7]) expect(offeredFilm(id, "threshold"), String(id)).toBe("threshold");
    // an old greeting in the mandala (the bulk sender's) is edited in Colour of the Year, the 11th film
    expect(offeredFilm(filmStyleOf(MIDNIGHT_LOOK), PERSONAL_STYLE)).toBe("fandeck");
  });

  it("offer the film of a studio's own numbers apart from the others, and only in the business studio (22 Dec 2026)", () => {
    expect(NUMBERS_LOOK).toBe(filmStyleLook(NUMBERS_STYLE));
    expect(keptLook(NUMBERS_LOOK)).toBe(NUMBERS_LOOK);
    expect(FILMS.some((f) => f.id === NUMBERS_STYLE)).toBe(false);
    // the personal maker never opens on it; the studio does
    expect(offeredFilm(NUMBERS_STYLE, PERSONAL_STYLE)).toBe(PERSONAL_STYLE);
    expect(studioFilm(NUMBERS_STYLE, DEFAULT_FILM_STYLE)).toBe(NUMBERS_STYLE);
    expect(studioFilm("moon", DEFAULT_FILM_STYLE)).toBe("reveal");
    expect(studioFilm("bogus", DEFAULT_FILM_STYLE)).toBe(DEFAULT_FILM_STYLE);
  });

  it("each carry a caption and a scene that need no logo, so the maker can use them as they are", () => {
    for (const f of ALL) {
      expect(f.line.length, f.id).toBeGreaterThan(10);
      expect(f.line.length, f.id).toBeLessThanOrEqual(60);
      expect(f.line, f.id).not.toMatch(/logo/i);
      expect(f.scene, f.id).not.toMatch(/logo/i);
      // a clause to follow a colon or lead a sentence: lower case, and no full stop
      expect(f.scene, f.id).toMatch(/^[a-z0-9]/);
      expect(f.scene, f.id).not.toMatch(/[.!?]$/);
      expect(filmScene(f.id)).toBe(f.scene);
      // the description for a business does name the logo
      expect(f.alt, f.id).toContain("your logo");
    }
  });

  it("keep fireworks out of the rooms", () => {
    for (const { id } of FILM_STYLES) {
      expect(fireworksFrom(id, true)).toBeNull();
      expect(fireworksFrom(id, false)).toBeNull();
    }
  });

  it("are stored as looks on the site's own film, which validation keeps", () => {
    expect(filmStyleLook("mandala")).toBe(MIDNIGHT_LOOK);
    for (const { id } of ALL) {
      const look = filmStyleLook(id);
      expect(isFilmStyleLook(look)).toBe(true);
      expect(isMidnightLook(look)).toBe(true);
      expect(filmStyleOf(look)).toBe(id);
      const r = validateGreetingInput({ recipientName: "Valued Customers", message: "Hi", style: "warm", seed: 3, occasion: "newyear", look });
      expect(r.ok && r.value.look).toBe(look);
    }
  });

  it("fall back to the mandala for any other look", () => {
    for (const look of ["sky:faded", "sky:mandala", "sky:bogus", "loft:dawn", "", null, undefined]) {
      expect(filmStyleOf(look)).toBe("mandala");
    }
    expect(isFilmStyleLook("sky:faded")).toBe(false);
    expect(isFilmStyleLook("loft:dawn")).toBe(false);
  });

  it("describe the business's logo by name", () => {
    expect(filmStyleLine("moon", "Apex Studio")).toContain("the Apex Studio logo rises");
    for (const { id } of ALL) expect(filmStyleLine(id, "Apex Studio"), id).toContain("Apex Studio logo");
  });

  it("keep a scene for each earlier style, except the mandala, which the renderer draws itself", () => {
    for (const { id } of EARLIER_STYLES) expect(Boolean(FILM_STYLE_SCENES[id])).toBe(id !== "mandala");
    for (const { id } of FILM_STYLES) expect(FILM_STYLE_SCENES[id]).toBeUndefined();
  });

  it("each have music of their own, and every note of a room's tune plays before the sign-off", () => {
    for (const { id } of ALL) if (id !== "mandala") expect(STYLE_SCORES[id], id).toBeTruthy();
    for (const { id } of FILM_STYLES) {
      const s = STYLE_SCORES[id];
      // A Year in Rooms sounds the rooms it passes through instead of the hours
      if (id !== "yearrooms") expect(s.hours, id).toBeTruthy();
      for (const [at] of s.tune) expect(MIDNIGHT + 0.4 + (at * 60) / s.bpm, id).toBeLessThan(T.closing[0] - 0.15);
    }
  });

  it("in the earlier styles, turn 2026 into 2027 at midnight, then bring the logo in, in the frame and above the words", () => {
    for (const [id, st] of Object.entries(FILM_STYLE_SCENES)) {
      if (!st) continue;
      // the year shows in the frame (the calendar writes it on its own pages)
      if (st.year) {
        expect(st.year.x, id).toBeGreaterThan(200);
        expect(st.year.x, id).toBeLessThan(880);
        expect(st.year.y, id).toBeLessThan(1100);
        // with a logo, it gives way only after it has rolled over and struck midnight
        expect(st.yearOut[0], id).toBeGreaterThanOrEqual(T.roll[1]);
      }
      // no badge until midnight has struck; every badge settled well before the film ends
      expect(st.badge(MIDNIGHT).shown, id).toBe(0);
      const end = st.badge(DURATION);
      expect(end.shown, id).toBe(1);
      expect(end.r, id).toBeCloseTo(end.R, 5);
      expect(end.x - end.r, id).toBeGreaterThan(60);
      expect(end.x + end.r, id).toBeLessThan(1020);
      expect(end.y + end.r, id).toBeLessThan(1110);
      expect(st.badge(LOGO_IN[1] + 0.3).shown, id).toBe(1);
    }
  });

  it("are pure functions of the time", () => {
    for (const st of Object.values(FILM_STYLE_SCENES)) {
      if (!st) continue;
      for (const t of [0, 5.6, 7.3, 9.9, 14]) expect(st.badge(t)).toEqual(st.badge(t));
    }
  });
});

describe("the maker's films (the user's requests, 15 Dec 2026: the Drawing Set to start with, and every film in the app)", () => {
  it("open on the Drawing Set, a room of its own apart from the mandala older greetings play", () => {
    expect(PERSONAL_STYLE).toBe("drawing");
    expect(isRoomId(PERSONAL_STYLE)).toBe(true);
    expect(PERSONAL_LOOK).toBe("sky:drawing");
    expect(filmStyleOf(PERSONAL_LOOK)).toBe("drawing");
    expect(PERSONAL_LOOK).not.toBe(MIDNIGHT_LOOK);
    expect(isMidnightLook(PERSONAL_LOOK)).toBe(true);
    // it is saved as a look, which validation keeps
    const r = validateGreetingInput({ recipientName: "Meera", message: "Hi", style: "warm", seed: 5, occasion: "newyear", look: PERSONAL_LOOK });
    expect(r.ok && r.value.look).toBe(PERSONAL_LOOK);
  });

  it("keep any film a greeting was made in, offered or retired, and everything else falls back to the mandala", () => {
    for (const { id } of ALL) {
      expect(keptLook(filmStyleLook(id)), id).toBe(filmStyleLook(id));
      expect(isFilmStyleLook(keptLook(filmStyleLook(id))), id).toBe(true);
    }
    expect(keptLook(PERSONAL_LOOK)).toBe(PERSONAL_LOOK);
    expect(keptLook(MIDNIGHT_LOOK)).toBe(MIDNIGHT_LOOK);
    for (const look of ["sky:nonsense", "sky:faded", "sky:mandala", "sky:night:drawing", "loft:dawn", "", null, undefined, 42]) {
      expect(keptLook(look), String(look)).toBe(MIDNIGHT_LOOK);
    }
  });

  it("describe a film without its logo for a link preview and a personal greeting", () => {
    expect(filmScene("drawing")).toContain("drafting sheet");
    expect(filmScene(filmStyleOf("sky:lanterns"))).toContain("lantern");
    expect(filmScene(filmStyleOf(MIDNIGHT_LOOK))).toContain("fireworks");
  });
});

describe("the studio's backdrop for each style", () => {
  /** A 2D context that records what is drawn, so a backdrop can be compared call for call. */
  function recorder() {
    const calls: unknown[] = [];
    const gradient = { addColorStop: (...a: unknown[]) => calls.push(["stop", ...a]) };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) return target[key];
        return (...args: unknown[]) => {
          calls.push([key, ...args]);
          return key.startsWith("create") ? gradient : undefined;
        };
      },
      set(target, key: string, value) {
        target[key] = value;
        calls.push(["set", key, value]);
        return true;
      },
    });
    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
  }
  const env = (t: number) => ({ W: 780, H: 9000, t, region: { x: 48, y: 552, w: 684, h: 768 } });

  it("names every style in a look the page alone uses, never one a greeting keeps", () => {
    for (const s of ALL) {
      const look = nightLook(s.id);
      expect(isNightLook(look)).toBe(true);
      expect(nightStyleOf(look)).toBe(s.id);
      expect(isFilmStyleLook(look)).toBe(false);
    }
    expect(nightStyleOf("sky:night:bogus")).toBe("mandala");
    expect(isNightLook(MIDNIGHT_LOOK)).toBe(false);
  });

  it("draws every style, the same way each time for the same moment", () => {
    for (const s of ALL) {
      const a = recorder();
      const b = recorder();
      drawAmbience(a.ctx, s.id, env(3.7), 1);
      drawAmbience(b.ctx, s.id, env(3.7), 1);
      expect(a.calls.length).toBeGreaterThan(5);
      expect(JSON.stringify(a.calls)).toBe(JSON.stringify(b.calls));
    }
  });

  it("draws nothing at strength zero", () => {
    const r = recorder();
    drawAmbience(r.ctx, "lanterns", env(2), 0);
    expect(r.calls).toEqual([]);
  });
});

// ——— Each style's colours (the user's request, 9 Dec 2026: "I want it to be colourful") ———

const lum = ([r, g, b]: readonly [number, number, number]) => {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(hexRgb(a)), lum(hexRgb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("the film styles' palettes", () => {
  it("give every style its own colours, and keep the site's own night for the mandala", () => {
    for (const s of ALL) expect(FILM_PALETTES[s.id]).toBeTruthy();
    const mandala = paletteOf("mandala");
    expect(mandala.sky).toEqual(["#060915", "#0b1229", "#111a3c", "#18224b"]);
    expect(mandala.name).toBe("#ffd86b");
    expect(mandala.body).toBeNull();
    expect(mandala.fireworks).toBeNull();
  });

  it("are all different skies, with fireworks in the earlier styles and none in the rooms", () => {
    const skies = new Set(ALL.map((s) => FILM_PALETTES[s.id].sky.join()));
    expect(skies.size).toBe(ALL.length);
    for (const { id } of EARLIER_STYLES.filter((x) => x.id !== "mandala")) {
      const p = FILM_PALETTES[id];
      expect(p.fireworks && p.fireworks.length >= 2).toBe(true);
      expect(p.body).not.toBeNull();
    }
    for (const { id } of FILM_STYLES) {
      expect(FILM_PALETTES[id].fireworks).toBeNull();
      expect(FILM_PALETTES[id].body).not.toBeNull();
      expect(FILM_PALETTES[id].metal).toBeTruthy();
    }
  });

  it("keep the words readable on the lower sky, where they sit (on a paper film, on its paper)", () => {
    for (const s of ALL) {
      const p = FILM_PALETTES[s.id];
      for (const bg of p.ground ? [p.ground] : p.sky.slice(1)) {
        for (const fg of [p.ink, p.inkDim, p.name]) expect(contrast(fg, bg), `${s.id} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keep the site's own text colours readable on each film's lower sky, where the studio's picker sits", () => {
    // the studio's page keeps the site's colours (starlight for the film's name, ink-dim for its number and caption) over the film's sky;
    // the maker wears the film's own (tests/pageTheme.test.ts)
    for (const s of ALL) {
      const p = FILM_PALETTES[s.id];
      for (const bg of p.sky.slice(2)) {
        expect(contrast("#fbf8f1", bg), `${s.id} starlight on ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast("#cfc8da", bg), `${s.id} ink-dim on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("turn the scenes' night-blue solids and gold into the style's own, and leave the mandala's alone", () => {
    const navy = [34, 45, 92] as const;
    const deep = [20, 28, 66] as const;
    const toast = makeTint(paletteOf("toast"), GOLD, CHAMP, PALE);
    expect(toast(navy)).toEqual(paletteOf("toast").body);
    const d = toast(deep);
    expect(d[2]).toBeLessThan(d[0]); // no longer blue
    expect(toast(GOLD)).toEqual(paletteOf("toast").lit);
    expect(toast([0, 0, 0])).toEqual([0, 0, 0]);
    expect(isNightBlue([207, 200, 218])).toBe(false); // the dim ink stays
    const mandala = makeTint(paletteOf("mandala"), GOLD, CHAMP, PALE);
    expect(mandala(navy)).toBe(navy);
    expect(mandala(GOLD)).toBe(GOLD);
  });
});
