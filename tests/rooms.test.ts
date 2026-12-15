/**
 * The ten rooms (src/midnight/rooms/): each draws the whole film, with a studio's logo
 * and without one, and the same moment always draws the same way.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FILM_STYLES } from "../shared/filmStyles.ts";
import type { LogoArt } from "../src/greeting/logo.ts";
import { paletteOf } from "../src/midnight/palettes.ts";
import { loadRooms, roomNow } from "../src/midnight/roomLoader.ts";
import { ROOMS } from "../src/midnight/rooms/index.ts";

/** A canvas whose context records what is drawn on it. */
function recorder(width = 4, height = 4) {
  const calls: unknown[] = [];
  const gradient = { addColorStop: (...a: unknown[]) => calls.push(["stop", ...a]) };
  const canvas = { width, height, getContext: (): unknown => ctx };
  const ctx = new Proxy({ canvas } as Record<string, unknown>, {
    get(target, key: string) {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        calls.push([key, ...args.map((a) => (typeof a === "number" ? Math.round(a * 1000) / 1000 : typeof a === "object" ? (a && (a as { logo?: true }).logo ? "logo" : "object") : a))]);
        if (key === "measureText") return { width: String(args[0]).length * 40 };
        if (key === "getImageData") return { data: new Uint8ClampedArray(16) };
        return key.startsWith("create") ? gradient : undefined;
      };
    },
    set(target, key: string, value) {
      target[key] = value;
      calls.push(["set", key, typeof value === "object" ? "object" : value]);
      return true;
    },
  });
  return { canvas, ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const logo = (solid: boolean): LogoArt => ({
  image: { logo: true } as unknown as CanvasImageSource,
  width: 400,
  height: 200,
  disc: solid ? "rgb(20,20,24)" : "#f6f1e7",
  solid,
  ...(solid ? { ground: { top: "rgb(30,30,36)", bottom: "rgb(10,10,12)" }, face: { logo: true } as unknown as CanvasImageSource } : {}),
  crop: { x: 0, y: 0, w: 400, h: 200 },
  outline: [],
});

/** The opening, the hours, midnight, the logo's arrival and the held last frame. */
const MOMENTS = [0, 2.6, 4.4, 5.6, 6.9, 7.4, 9, 14];

describe("the studio's rooms", () => {
  beforeAll(() => vi.stubGlobal("document", { createElement: () => recorder().canvas }));
  afterAll(() => vi.unstubAllGlobals());

  it("are one for each style, and arrive when asked for", async () => {
    expect(Object.keys(ROOMS).sort()).toEqual(FILM_STYLES.map((s) => s.id).sort());
    await loadRooms();
    for (const { id } of FILM_STYLES) expect(roomNow(id)).toBe(ROOMS[id]);
    expect(roomNow("mandala")).toBeNull();
    expect(roomNow("toast")).toBeNull();
  });

  it.each(FILM_STYLES.map((s) => s.id))("%s draws the same way each time, with a logo or none, and never by chance", (id) => {
    const random = vi.spyOn(Math, "random");
    const draw = (ft: number, art: LogoArt | null) => {
      const r = recorder(1080, 1920);
      ROOMS[id].draw({ c: r.ctx, s: 1, t: ft, ft, pal: paletteOf(id), art, left: -200, right: 1280 });
      return r.calls;
    };
    for (const art of [null, logo(false), logo(true)]) {
      for (const ft of MOMENTS) {
        draw(ft, art); // the first draw also paints the cached surfaces
        const calls = draw(ft, art);
        expect(JSON.stringify(calls)).toBe(JSON.stringify(draw(ft, art)));
        // no number on its way to the canvas is broken
        expect(JSON.stringify(calls)).not.toMatch(/NaN|Infinity|undefined,\d|null,null/);
      }
    }
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it("shows the logo once it has arrived, and not before", () => {
    for (const { id } of FILM_STYLES) {
      for (const art of [logo(false), logo(true)]) {
        const drawn = (ft: number) => {
          const r = recorder(1080, 1920);
          ROOMS[id].draw({ c: r.ctx, s: 1, t: ft, ft, pal: paletteOf(id), art, left: -40, right: 1120 });
          return r.calls.some((c) => Array.isArray(c) && c[0] === "drawImage" && c[1] === "logo");
        };
        expect(drawn(14), id).toBe(true);
        expect(drawn(5.6), id).toBe(false);
      }
    }
  });
});
