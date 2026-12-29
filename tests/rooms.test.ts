/**
 * The rooms (the ten in src/midnight/rooms/ and the films in src/midnight/project/):
 * each draws the whole film, with a studio's logo and without one, and the same moment always
 * draws the same way.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FILMS, FILM_STYLES, PERSONAL_LOOK, RETIRED_FILMS, filmStyleLook } from "../shared/filmStyles.ts";
import { MIDNIGHT_LOOK } from "../shared/greeting.ts";
import type { Milestones } from "../shared/milestones.ts";
import type { LogoArt } from "../src/greeting/logo.ts";
import { roomsFor } from "../src/midnight/project/milestonesRooms.ts";
import { paletteOf } from "../src/midnight/palettes.ts";
import { DIAL_STAGE, MidnightRenderer, ROOM_STAGE, roomClock, stageGeomOf } from "../src/midnight/renderer.ts";
import { STYLE_REST } from "../src/midnight/styles.ts";
import { DURATION, STAGE_SETTLE } from "../src/midnight/timeline.ts";
import { loadAllRooms, loadRoom, loadRooms, roomNow } from "../src/midnight/roomLoader.ts";
import { ROOMS } from "../src/midnight/rooms/index.ts";
import type { Room } from "../src/midnight/rooms/kit.ts";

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
        if (key === "getTransform") return { a: 1, b: 0 };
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

/** A room that has arrived (each test loads them all first). */
const roomOf = (id: (typeof FILM_STYLES)[number]["id"]): Room => {
  const room = roomNow(id);
  if (!room) throw new Error(`${id} has not arrived`);
  return room;
};

describe("the studio's rooms", () => {
  beforeAll(async () => {
    vi.stubGlobal("document", { createElement: () => recorder().canvas });
    await loadAllRooms();
  });
  afterAll(() => vi.unstubAllGlobals());

  it("are one for each style, and arrive when asked for", async () => {
    // the ten are one chunk; each project film is a chunk of its own
    for (const id of Object.keys(ROOMS)) expect(FILM_STYLES.some((s) => s.id === id), id).toBe(true);
    await loadRooms();
    for (const id of Object.keys(ROOMS) as Array<keyof typeof ROOMS>) expect(roomNow(id)).toBe(ROOMS[id]);
    await loadRoom("sketch");
    await loadAllRooms();
    for (const { id } of FILM_STYLES) expect(roomNow(id), id).toBeTruthy();
    await loadRoom("mandala");
    expect(roomNow("mandala")).toBeNull();
    expect(roomNow("toast")).toBeNull();
  });

  it.each(FILM_STYLES.map((s) => s.id))("%s draws the same way each time, with a logo or none, framed or in the maker's window, and never by chance", (id) => {
    const random = vi.spyOn(Math, "random");
    const draw = (ft: number, art: LogoArt | null, windowed: boolean) => {
      const r = recorder(1080, 1920);
      roomOf(id).draw({ c: r.ctx, s: 1, t: ft, ft, pal: paletteOf(id), art, left: -200, right: 1280, top: -300, bottom: 2220, windowed });
      return r.calls;
    };
    for (const windowed of [false, true]) {
      for (const art of [null, logo(false), logo(true)]) {
        for (const ft of MOMENTS) {
          draw(ft, art, windowed); // the first draw also paints the cached surfaces
          const calls = draw(ft, art, windowed);
          expect(JSON.stringify(calls)).toBe(JSON.stringify(draw(ft, art, windowed)));
          // no number on its way to the canvas is broken
          expect(JSON.stringify(calls)).not.toMatch(/NaN|Infinity|undefined,\d|null,null/);
        }
      }
    }
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it("make a costly film's textures one per call for the maker's warm-up, and then say they are done", () => {
    const stepped = FILM_STYLES.map((s) => s.id).filter((id) => roomOf(id).prepare);
    expect(stepped).toContain("reveal");
    for (const id of stepped) {
      let calls = 0;
      while (roomOf(id).prepare!() && calls < 100) calls++;
      expect(calls, id).toBeLessThan(100);
      // made, it has nothing left to do
      expect(roomOf(id).prepare!(), id).toBe(false);
    }
  });

  it.each(FILM_STYLES.map((s) => s.id))("%s shows the logo once it has arrived, and not before", (id) => {
    for (const art of [logo(false), logo(true)]) {
      const drawn = (ft: number) => {
        const r = recorder(1080, 1920);
        roomOf(id).draw({ c: r.ctx, s: 1, t: ft, ft, pal: paletteOf(id), art, left: -40, right: 1120 });
        return r.calls.some((c) => Array.isArray(c) && c[0] === "drawImage" && c[1] === "logo");
      };
      expect(drawn(14), id).toBe(true);
      expect(drawn(5.6), id).toBe(false);
    }
  });
});

describe("the Full House: a studio's own numbers (the user's request, 22 Dec 2026)", () => {
  beforeAll(async () => {
    vi.stubGlobal("document", { createElement: () => recorder().canvas });
    await loadAllRooms();
  });
  afterAll(() => vi.unstubAllGlobals());

  const ITEMS = [
    { value: "1,480+", label: "Homes finished" },
    { value: "1.5 lakh", label: "Sq ft designed" },
    { value: "98%", label: "Repeat clients" },
    { value: "24", label: "Villas" },
  ];
  const draw = (ft: number, numbers: Milestones | undefined, art: LogoArt | null = null) => {
    const r = recorder(1080, 1920);
    roomOf("milestones").draw({ c: r.ctx, s: 1, t: ft, ft, pal: paletteOf("milestones"), art, left: -200, right: 1280, top: -300, bottom: 2220, numbers });
    return r.calls;
  };
  const words = (calls: unknown[]) => calls.flatMap((c) => (Array.isArray(c) && c[0] === "fillText" ? [String(c[1])] : []));

  it("shows every number it is given, exactly as given, with one to four of them, to the last frame", () => {
    for (let n = 1; n <= 4; n++) {
      const numbers = { items: ITEMS.slice(0, n), note: "Hyderabad · Since 2014" };
      for (const ft of [5.6, 9, 14]) {
        const said = words(draw(ft, numbers));
        for (const { label } of numbers.items) expect(said, `${n} at ${ft}`).toContain(label);
        for (const figure of ["1,480", "1.5", "98", "24"].slice(0, n)) expect(said, `${n} at ${ft}`).toContain(figure);
        if (n > 1) expect(said).toContain("lakh");
        expect(said).toContain("Hyderabad · Since 2014");
        // the rooms not asked for are not there, and nothing else is claimed
        for (const { label } of ITEMS.slice(n)) expect(said).not.toContain(label);
      }
    }
  });

  it("never makes a number up: with none, no figure stands in any room", () => {
    for (const ft of [1, 5, 14]) expect(words(draw(ft, undefined)).filter((w) => !["202", "6", "7"].includes(w)), String(ft)).toEqual([]);
  });

  it("counts up in time for each room's visit, and draws the same frame the same way whatever came before", () => {
    const numbers = { items: ITEMS };
    // the first number is still running when the film opens, and has landed before the second room is reached
    expect(words(draw(0.2, numbers))).not.toContain("1,480");
    expect(words(draw(1.05, numbers))).toContain("1,480");
    expect(words(draw(0.6, numbers))).not.toContain("Sq ft designed");
    for (const ft of [0, 0.7, 2.3, 4.5, 5.2, 7, 14]) {
      draw(ft, numbers, logo(false));
      const calls = JSON.stringify(draw(ft, numbers, logo(false)));
      draw(9, { items: ITEMS.slice(0, 1) });
      expect(JSON.stringify(draw(ft, numbers, logo(false))), String(ft)).toBe(calls);
      expect(calls).not.toMatch(/NaN|Infinity/);
    }
  });

  it("gives each number a room that suits it, and no two the same one", () => {
    expect(roomsFor(["Homes finished", "Happy homeowners", "Years of design", "Cities we work in"])).toEqual(["living", "dining", "study", "balcony"]);
    expect(roomsFor(["Sq ft designed", "Rooms designed", "People on our team", "Five-star reviews"])).toEqual(["kitchen", "bedroom", "drafting", "nook"]);
    for (const labels of [["Villas", "Villas", "Flats", "Homes"], ["x", "y", "z", "w"], ["Repeat clients", "Five-star reviews", "Clients", "Customers"]]) expect(new Set(roomsFor(labels)).size).toBe(4);
  });
});

describe("the maker's Drawing Set (the user's request, 15 Dec 2026)", () => {
  beforeAll(async () => {
    vi.stubGlobal("document", { createElement: () => recorder().canvas });
    await loadAllRooms();
  });
  afterAll(() => vi.unstubAllGlobals());

  it("builds on the stage at three times the film's pace, then rests as it is after its events", () => {
    expect(roomClock(0)).toBe(0);
    expect(roomClock(3)).toBeCloseTo(STYLE_REST, 9);
    // no jump where the build hands over to the rest, and never backwards or past the film's end
    expect(Math.abs(roomClock(3 + 1e-6) - roomClock(3 - 1e-6))).toBeLessThan(1e-4);
    let last = -1;
    for (let t = 0; t <= 90; t += 0.05) {
      const ft = roomClock(t);
      expect(ft).toBeGreaterThanOrEqual(last);
      expect(ft).toBeLessThanOrEqual(DURATION);
      last = ft;
    }
    // reduced motion paints the settled frame: every event of the room (the logo's plotting ends at 7.9) is done by then
    expect(roomClock(STAGE_SETTLE)).toBeGreaterThan(8);
    expect(roomClock(1000)).toBe(DURATION);
  });

  it("fits a room into a box that holds its sheet and the name beneath it, and the dial into its own", () => {
    for (const { id } of FILM_STYLES) expect(stageGeomOf(filmStyleLook(id)), id).toBe(ROOM_STAGE);
    expect(stageGeomOf(PERSONAL_LOOK)).toBe(ROOM_STAGE);
    for (const look of [MIDNIGHT_LOOK, "sky:faded", "sky:night:drawing", "sky:doors", "", null, undefined]) expect(stageGeomOf(look), String(look)).toBe(DIAL_STAGE);
    const { box, middle } = ROOM_STAGE;
    // the Drawing Set's sheet runs x 60 to 1020 and y 150 to 1090; the stage's name sits on the baseline y 1250
    expect(box.x).toBeLessThanOrEqual(60);
    expect(box.x + box.w).toBeGreaterThanOrEqual(1020);
    expect(box.y).toBeLessThanOrEqual(150);
    expect(box.y + box.h).toBeGreaterThan(1250);
    expect(middle).toBeGreaterThan(box.y);
    expect(middle).toBeLessThan(box.y + box.h);
  });

  /** One frame of the maker's stage, as the calls drawn on a recording canvas. */
  const stage = (look: string, name: string, t: number) => {
    const r = recorder(780, 1700);
    const renderer = new MidnightRenderer(r.canvas as unknown as HTMLCanvasElement, "stage");
    // the page sizes the stage before it says which film this is
    renderer.resize(780, 1700, { x: 40, y: 400, w: 700, h: 700 });
    renderer.setData({ recipientName: name, message: "", seed: 3, look });
    renderer.draw(t);
    return r.calls;
  };
  const wrote = (calls: unknown[], text: string) => calls.some((c) => Array.isArray(c) && c[0] === "fillText" && c[1] === text);

  it("draws the room and the typed name on the stage, the same way each time", () => {
    const random = vi.spyOn(Math, "random");
    for (const t of [0.5, 2, 3.3, 8]) {
      const calls = stage(PERSONAL_LOOK, "Meera", t);
      expect(JSON.stringify(calls)).toBe(JSON.stringify(stage(PERSONAL_LOOK, "Meera", t)));
      expect(JSON.stringify(calls)).not.toMatch(/NaN|Infinity/);
    }
    const settled = stage(PERSONAL_LOOK, "Meera", STAGE_SETTLE);
    expect(wrote(settled, "ELEVATION A  ·  LIVING")).toBe(true);
    expect(wrote(settled, "Meera")).toBe(true);
    // no name typed yet: the room alone
    expect(wrote(stage(PERSONAL_LOOK, "", STAGE_SETTLE), "ELEVATION A  ·  LIVING")).toBe(true);
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it("draws every one of the films on offer on the maker's stage, with the typed name, the same way each time and by no chance", () => {
    const random = vi.spyOn(Math, "random");
    for (const { id } of FILMS) {
      const look = filmStyleLook(id);
      for (const t of [0.4, 2.5, STAGE_SETTLE]) {
        const calls = stage(look, "Meera", t);
        expect(JSON.stringify(calls), `${id} at ${t}`).toBe(JSON.stringify(stage(look, "Meera", t)));
        expect(JSON.stringify(calls), `${id} at ${t}`).not.toMatch(/NaN|Infinity/);
      }
      expect(wrote(stage(look, "Meera", STAGE_SETTLE), "Meera"), id).toBe(true);
      // no name typed yet: the film alone
      expect(wrote(stage(look, "", STAGE_SETTLE), "Meera"), id).toBe(false);
    }
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it("leaves the mandala to the greetings that were made in it", () => {
    const calls = stage(MIDNIGHT_LOOK, "Meera", STAGE_SETTLE);
    expect(wrote(calls, "ELEVATION A  ·  LIVING")).toBe(false);
    expect(wrote(calls, "Meera")).toBe(true);
  });

  it("gives the site's address in the video of every film, at the foot and in the closing", () => {
    const video = (look: string, t: number) => {
      const r = recorder(1080, 1920);
      const renderer = new MidnightRenderer(r.canvas as unknown as HTMLCanvasElement, "play");
      renderer.showInvite = true; // as the exporter sets it
      renderer.resize(1080, 1920);
      renderer.setData({ recipientName: "Meera", message: "Joy in every room.", seed: 3, look });
      renderer.draw(t);
      return r.calls;
    };
    const retired = Object.keys(RETIRED_FILMS) as Array<keyof typeof RETIRED_FILMS>;
    for (const look of new Set([...FILMS.map((f) => filmStyleLook(f.id)), ...retired.map((id) => filmStyleLook(id)), MIDNIGHT_LOOK])) {
      expect(wrote(video(look, 5), "Made with love by Interioring · ny27.interioring.com"), look).toBe(true);
      const closing = video(look, DURATION);
      expect(wrote(closing, "Free at ny27.interioring.com"), look).toBe(true);
      expect(JSON.stringify(closing), look).not.toContain("diwali2026");
    }
  });
});
