/**
 * The Full House's rooms: eight interiors, each a set of shapes that is drawn first as bare lines
 * (the designer's drawing) and then as the finished, painted and lit room. A number gets the room
 * that suits what it counts (homes, a living room; homeowners, a laid table; years, a study; cities,
 * a balcony over a skyline), and no two numbers share one.
 *
 * Coordinates are the room's own: x from its middle, y up from where the furniture stands (so
 * negative), about 84 units to a metre. The middle of the wall is kept clear above 68 units for
 * the number and its label; anything taller stands at the sides (`text` says where the words go).
 */
import { TAU, arcPts, css, glow, grain, layer, mix, mulberry32, poly, pool, rgba, vGrad, type Colour, type Pt } from "./kit.ts";

export type RoomKind = "living" | "dining" | "study" | "balcony" | "kitchen" | "bedroom" | "drafting" | "nook";

export interface Shape {
  p: ReadonlyArray<Pt>;
  /** The finished colour, shaded from light to dark down its height; none for a line. */
  fill?: string;
  /** A line in the finished room: its colour and width. */
  ink?: string;
  w?: number;
  /** Too small to draw as a line first. */
  quiet?: boolean;
}
export interface Lamp {
  x: number;
  y: number;
  /** How far its light reaches. */
  r: number;
}
export interface Interior {
  wall: string;
  floor: string;
  /** Open to the evening instead of a wall. */
  open?: boolean;
  shapes: Shape[];
  lamps: Lamp[];
  /** The middle of the clear wall, and how wide it is. */
  text: { x: number; w: number };
}

const OAK = "#bd8a55";
const WALNUT = "#71492d";
const LINEN = "#eadbc0";
const BRASS = "#d9a950";
const LEAF = "#6b9a62";
const LEAF_DARK = "#46734e";
const CLAY = "#c8663f";
const OCHRE = "#dda447";
const NAVY = "#2c455e";
const CREAM = "#f6ead3";
const BLUSH = "#dba08c";
const SHADE = "#ffe2ae";
const SOOT = "#2a2c33";

/** What is on the wall behind the shapes, by room: deep enough for ivory figures to read on it. */
const WALLS: Record<RoomKind, string> = {
  living: "#94452e",
  dining: "#37594a",
  study: "#2a4967",
  balcony: "#4a3358",
  kitchen: "#855718",
  bedroom: "#6d3f54",
  drafting: "#23595c",
  nook: "#6c6028",
};
const FLOORS: Record<RoomKind, string> = {
  living: "#a8754a",
  dining: "#8f6a48",
  study: "#a37a50",
  balcony: "#8d7f78",
  kitchen: "#b9a48a",
  bedroom: "#a57c58",
  drafting: "#94887a",
  nook: "#a8754a",
};

// ——— Shapes ———

/** A rounded rectangle's outline from its top left (x, y). */
function box(x: number, y: number, w: number, h: number, r = 0): Pt[] {
  if (r <= 0)
    return [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
      [x, y],
    ];
  const q = Math.min(r, w / 2, h / 2);
  const at = (cx: number, cy: number, a: number) => arcPts(cx, cy, q, a, a + Math.PI / 2, 4);
  const out: Pt[] = [...at(x + q, y + q, Math.PI), ...at(x + w - q, y + q, -Math.PI / 2), ...at(x + w - q, y + h - q, 0), ...at(x + q, y + h - q, Math.PI / 2)];
  out.push(out[0]!);
  return out;
}
const oval = (cx: number, cy: number, rx: number, ry: number, n = 22): Pt[] => arcPts(0, 0, 1, 0, TAU, n).map(([x, y]) => [cx + x * rx, cy + y * ry] as const);
/** A closed polygon. */
const shape = (...pts: Pt[]): Pt[] => [...pts, pts[0]!];
/** A leaf from (x, y) growing `len` at angle `a`, `fat` wide. */
function leaf(x: number, y: number, a: number, len: number, fat: number): Pt[] {
  const out: Pt[] = [];
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  for (const side of [1, -1]) {
    for (let i = 0; i <= 6; i++) {
      const k = side > 0 ? i / 6 : 1 - i / 6;
      const off = Math.sin(k * Math.PI) * fat * side;
      out.push([x + ux * len * k - uy * off, y + uy * len * k + ux * off]);
    }
  }
  return out;
}

/** A set of shapes, and the pieces that recur from room to room. */
class Furnishing {
  shapes: Shape[] = [];
  lamps: Lamp[] = [];
  fill(p: ReadonlyArray<Pt>, fill: string, quiet = false) {
    this.shapes.push({ p, fill, quiet });
    return this;
  }
  line(p: ReadonlyArray<Pt>, ink: string, w = 2, quiet = false) {
    this.shapes.push({ p, ink, w, quiet });
    return this;
  }
  lamp(x: number, y: number, r: number) {
    this.lamps.push({ x, y, r });
    return this;
  }
  /** A tall pot plant, its leaves fanning from one stem. */
  plant(x: number, tall: number, pot = CREAM, seed = 3) {
    const r = mulberry32(seed);
    const top = -26;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.27 + (r() - 0.5) * 0.12;
      const len = (tall - 26) * (0.72 + r() * 0.28) * (1 - Math.abs(i - 4) * 0.075);
      this.fill(leaf(x, top, a, len, 5.5 + r() * 3), i % 2 ? LEAF : LEAF_DARK, i % 3 === 1);
    }
    return this.fill(shape([x - 15, -28], [x + 15, -28], [x + 11, 0], [x - 11, 0]), pot);
  }
  /** A small table lamp, its shade lit. */
  tableLamp(x: number, base: number, s = 1) {
    this.line([[x, base], [x, base - 20 * s]], BRASS, 3);
    this.fill(oval(x, base - 1, 9 * s, 2.5), BRASS, true);
    return this.fill(shape([x - 8 * s, base - 40 * s], [x + 8 * s, base - 40 * s], [x + 14 * s, base - 18 * s], [x - 14 * s, base - 18 * s]), SHADE).lamp(x, base - 26 * s, 92);
  }
  /** A dome pendant on its cord. */
  pendant(x: number, top: number, y: number, r = 28) {
    this.line([[x, top], [x, y - 26]], BRASS, 2);
    this.fill([...arcPts(x, y, r, Math.PI, TAU, 14), [x - r, y]], BRASS);
    return this.fill(oval(x, y + 1, r * 0.43, 5, 12), SHADE, true).lamp(x, y + 6, r * 4.7);
  }
  /** A framed print on the wall. */
  print(x: number, y: number, w: number, h: number, ground: string, mark: string) {
    this.fill(box(x, y, w, h), BRASS);
    this.fill(box(x + 2.5, y + 2.5, w - 5, h - 5), ground, true);
    this.fill(arcPts(x + w / 2, y + h * 0.74, w * 0.26, Math.PI, TAU, 10), mark, true);
    return this.fill(oval(x + w * 0.62, y + h * 0.32, w * 0.09, w * 0.09, 10), mark, true);
  }
  /** Curtains drawn back at a side: folds from the ceiling to the floor. */
  curtain(x0: number, x1: number, top: number, colour: string) {
    const n = 4;
    const dx = (x1 - x0) / n;
    for (let i = 0; i < n; i++) this.fill(box(x0 + dx * i, top, dx, -top - 2, 2), css(mix(colour, i % 2 ? "#000000" : "#ffffff", 0.09)), i > 0 && i < n - 1);
    return this;
  }
  /** A dining chair seen from the side, its back away from the table. `d` 1 faces right. */
  chair(x: number, d: 1 | -1, wood: string) {
    this.fill(box(d > 0 ? x - 17 : x + 13, -68, 4, 68, 1), wood);
    this.fill(box(x - 17, -36, 34, 6, 2), wood);
    return this.fill(box(d > 0 ? x + 11 : x - 15, -32, 4, 32, 1), wood, true);
  }
}

// ——— The eight interiors ———

/** `hw`: half the room's width. `top`: its ceiling (negative). `wide`: a room the width of the house. */
type Build = (s: Furnishing, hw: number, top: number, wide: boolean) => { x: number; w: number };

const living: Build = (s, hw, _top, wide) => {
  s.fill(oval(0, 3, 138, 6), OCHRE, true);
  s.plant(-(hw - 42), 118, CREAM, 3);
  for (const x of [-80, 74]) s.fill(box(x, -9, 6, 9), WALNUT, true);
  s.fill(box(-84, -66, 168, 40, 10), LINEN);
  s.fill(box(-93, -34, 186, 26, 6), css(mix(LINEN, "#8a6b4a", 0.18)));
  s.fill(box(-78, -44, 77, 17, 5), css(mix(LINEN, "#ffffff", 0.25)));
  s.fill(box(1, -44, 77, 17, 5), css(mix(LINEN, "#ffffff", 0.25)));
  s.fill(shape([-74, -60], [-46, -66], [-42, -42], [-70, -39]), OCHRE);
  s.fill(shape([44, -64], [72, -59], [70, -38], [42, -42]), NAVY);
  s.fill(box(-104, -52, 24, 44, 8), LINEN);
  s.fill(box(80, -52, 24, 44, 8), LINEN);
  // the cat, asleep in the middle of it
  s.fill(oval(4, -50, 18, 8), SOOT, true);
  s.fill(oval(20, -53, 7, 6), SOOT, true);
  s.fill(shape([15, -57], [17, -63], [21, -58]), SOOT, true);
  s.fill(shape([21, -58], [25, -63], [26, -56]), SOOT, true);
  s.line([[-13, -47], [-20, -43], [-15, -40]], SOOT, 3.4, true);
  // the floor lamp
  const lx = hw - 46;
  s.fill(oval(lx, -1, 15, 3), BRASS, true);
  s.line([[lx, -2], [lx, -128]], BRASS, 3);
  s.fill(shape([lx - 13, -156], [lx + 13, -156], [lx + 24, -124], [lx - 24, -124]), SHADE);
  s.lamp(lx, -136, 150);
  if (wide) {
    // a low table and a chair, and prints on the long wall
    s.fill(box(-250, -52, 58, 34, 9), CLAY);
    s.fill(box(-256, -30, 70, 20, 7), css(mix(CLAY, "#000000", 0.12)));
    s.fill(box(-252, -11, 5, 11), WALNUT, true).fill(box(-195, -11, 5, 11), WALNUT, true);
    s.print(-268, -166, 44, 58, CREAM, CLAY).print(-216, -152, 36, 44, CREAM, NAVY);
    s.fill(box(214, -44, 76, 6, 2), WALNUT).fill(box(220, -38, 64, 34, 2), OAK);
    s.fill(box(232, -62, 9, 18, 3), NAVY).fill(leaf(236, -60, -1.9, 34, 5), LEAF, true).fill(leaf(236, -60, -1.2, 32, 5), LEAF_DARK, true);
    s.print(222, -168, 62, 74, CREAM, OCHRE);
  }
  return { x: wide ? 0 : -11, w: wide ? 336 : 278 };
};

const dining: Build = (s, hw, top, wide) => {
  for (const x of [-62, 0, 62]) {
    s.fill(box(x - 17, -67, 34, 30, 9), OAK);
    s.fill(box(x - 11, -61, 22, 18, 6), css(mix(OAK, "#000000", 0.3)), true);
  }
  s.chair(-134, 1, OAK).chair(134, -1, OAK);
  s.fill(shape([-84, -50], [-74, -50], [-66, 0], [-76, 0]), WALNUT);
  s.fill(shape([84, -50], [74, -50], [66, 0], [76, 0]), WALNUT);
  s.fill(box(-112, -56, 224, 8, 2), WALNUT);
  // laid for the people who live here
  for (const x of [-84, -44, 44, 84]) s.fill(oval(x, -57.5, 13, 2.4, 12), CREAM, true);
  s.fill(arcPts(0, -62, 16, 0, Math.PI, 10), BRASS);
  for (const [x, y] of [[-8, -63], [0, -65], [8, -63]] as const) s.fill(oval(x, y, 5, 5, 12), OCHRE, true);
  // a pendant over each end
  const px = hw - 46;
  for (const x of [-px, px]) s.pendant(x, top, -120);
  if (wide) {
    s.fill(box(-292, -62, 104, 58, 3), OAK).line([[-240, -58], [-240, -8]], WALNUT, 2);
    s.fill(box(-272, -92, 14, 30, 5), CLAY).fill(box(-250, -80, 12, 18, 4), CREAM).fill(box(-232, -86, 10, 24, 4), NAVY);
    s.print(196, -166, 48, 62, CREAM, LEAF_DARK).print(252, -166, 48, 62, CREAM, CLAY);
    s.plant(276, 92, CLAY, 8);
  }
  return { x: 0, w: wide ? 340 : 258 };
};

const study: Build = (s, hw, _top, wide) => {
  // the shelf of finished projects
  const x0 = hw - 96;
  s.fill(box(x0, -172, 80, 170, 2), WALNUT);
  const r = mulberry32(41);
  const spines = [CREAM, CLAY, OCHRE, LEAF, BLUSH, NAVY, LINEN];
  for (let row = 0; row < 5; row++) {
    const y = -138 + row * 33;
    s.fill(box(x0 + 5, y - 28, 70, 28), css(mix(WALNUT, "#000000", 0.45)), true);
    s.line([[x0 + 4, y + 1], [x0 + 76, y + 1]], OAK, 3);
    let x = x0 + 8;
    while (x < x0 + 62) {
      const w = 5 + r() * 6;
      const h = 17 + r() * 9;
      if (r() < 0.86) s.fill(box(x, y - h, w, h, 0.6), spines[Math.floor(r() * spines.length)]!, true);
      x += w + 0.8;
    }
  }
  // the desk
  const d = -40;
  s.fill(box(d - 98, -52, 46, 52, 2), OAK).line([[d - 96, -34], [d - 54, -34]], WALNUT, 1.6, true).line([[d - 96, -17], [d - 54, -17]], WALNUT, 1.6, true);
  s.fill(shape([d + 84, -52], [d + 92, -52], [d + 98, 0], [d + 91, 0]), OAK);
  s.fill(box(d - 106, -57, 212, 7, 2), css(mix(OAK, "#ffffff", 0.12)));
  s.fill(box(d - 10, -66, 48, 34, 9), CLAY);
  s.fill(box(d - 14, -34, 56, 9, 4), css(mix(CLAY, "#000000", 0.16)));
  s.line([[d + 14, -25], [d + 14, -8]], BRASS, 3).line([[d - 8, 0], [d + 14, -9], [d + 36, 0]], BRASS, 3);
  s.fill(box(d - 46, -61, 28, 4, 1), CREAM, true).fill(box(d - 43, -65, 24, 4, 1), NAVY, true);
  s.tableLamp(d - 82, -57, 0.46);
  s.lamps[s.lamps.length - 1] = { x: d - 82, y: -70, r: 118 };
  s.lamp(x0 + 40, -166, 96);
  if (wide) {
    s.print(-300, -168, 46, 60, CREAM, NAVY).print(-246, -168, 46, 60, CREAM, OCHRE);
    s.plant(-282, 88, CREAM, 6);
    s.fill(box(212, -58, 70, 30, 8), LINEN).fill(box(206, -34, 82, 24, 7), css(mix(LINEN, "#8a6b4a", 0.2))).fill(box(210, -11, 5, 11), WALNUT, true).fill(box(279, -11, 5, 11), WALNUT, true);
  }
  return { x: wide ? 0 : -42, w: wide ? 340 : 256 };
};

const balcony: Build = (s, hw, top, wide) => {
  // the railing, and the city beyond it (the skyline is painted with the sky)
  for (let x = -hw + 24; x < hw - 16; x += 13) s.fill(box(x, -44, 2.4, 42), BRASS, true);
  s.fill(box(-hw + 18, -49, 2 * hw - 36, 5, 2), BRASS);
  s.fill(box(-hw + 18, -7, 2 * hw - 36, 4, 1), BRASS);
  s.plant(-(hw - 42), 78, CLAY, 5);
  s.plant(-(hw - 82), 54, CREAM, 9);
  // the hanging chair
  const x = hw - 60;
  s.line([[x, top], [x, -128]], BRASS, 2.4);
  s.fill(oval(x, -76, 35, 52, 30), css(mix(OAK, "#ffffff", 0.1)));
  s.fill(oval(x - 2, -70, 26, 40, 26), "#3a2436");
  s.fill(oval(x - 2, -48, 25, 17, 20), CREAM);
  s.fill(shape([x - 14, -78], [x + 8, -80], [x + 10, -54], [x - 12, -52]), OCHRE);
  // a lantern on the floor
  s.fill(box(48, -26, 17, 25, 2), BRASS).fill(box(51, -22, 11, 18, 1), SHADE, true).lamp(56.5, -13, 92);
  s.fill(box(74, -19, 13, 18, 2), BRASS).fill(box(76.5, -16, 8, 12, 1), SHADE, true).lamp(80, -10, 60);
  if (wide) {
    s.fill(box(-232, -40, 92, 8, 3), OAK).fill(box(-228, -32, 6, 32), OAK, true).fill(box(-150, -32, 6, 32), OAK, true);
    s.fill(box(-226, -52, 82, 12, 5), LINEN).fill(shape([-216, -72], [-192, -74], [-190, -52], [-214, -52]), CLAY);
    s.plant(214, 70, CREAM, 12);
  }
  return { x: wide ? 0 : -34, w: wide ? 340 : 262 };
};

const kitchen: Build = (s, hw, top, wide) => {
  const green = "#48685a";
  const x0 = -hw + 16;
  // the tall unit
  s.fill(box(x0, -164, 60, 162, 2), CREAM).line([[x0 + 30, -160], [x0 + 30, -6]], "#cbb48e", 1.6);
  s.line([[x0 + 25, -96], [x0 + 25, -76]], BRASS, 2.4, true).line([[x0 + 35, -96], [x0 + 35, -76]], BRASS, 2.4, true);
  // the run of cabinets
  const a = x0 + 64;
  const b = hw - 18;
  s.fill(box(a, -56, b - a, 52), green);
  const n = Math.round((b - a) / 46);
  for (let i = 0; i < n; i++) {
    const w = (b - a) / n;
    s.line(box(a + i * w + 3, -52, w - 6, 42, 1), css(mix(green, "#ffffff", 0.22)), 1.4, i % 2 === 1);
    s.fill(box(a + i * w + w / 2 - 7, -48, 14, 2.4, 1), BRASS, true);
  }
  // the oven, its light on
  const oven = a + ((b - a) / n) * Math.round(n * 0.58);
  s.fill(box(oven + 2, -53, (b - a) / n - 4, 45, 2), SOOT).fill(box(oven + 7, -40, (b - a) / n - 14, 25, 2), SHADE, true).line([[oven + 7, -46], [oven + (b - a) / n - 7, -46]], BRASS, 2, true);
  s.fill(box(a - 3, -62, b - a + 6, 7, 1.5), CREAM);
  // a tap, a bowl of lemons and a kettle on it
  s.line([[a + 52, -62], [a + 52, -70], [a + 57, -73], [a + 63, -70], [a + 63, -67]], BRASS, 3);
  s.fill(arcPts(a + 122, -67, 13, 0, Math.PI, 9), CREAM);
  for (const [dx, dy] of [[-6, -67], [1, -69], [7, -67]] as const) s.fill(oval(a + 122 + dx, dy, 4.6, 4, 10), OCHRE, true);
  // the open shelves
  const sx = hw - 82;
  for (const y of [-104, -138]) {
    s.fill(box(sx, y, 66, 5, 1), OAK);
    for (let i = 0; i < 4; i++) s.fill(box(sx + 5 + i * 15, y - 15 - (i % 2) * 4, 10, 15 + (i % 2) * 4, 2), [CREAM, CLAY, LINEN, NAVY][(i + (y < -110 ? 1 : 0)) % 4]!, true);
  }
  s.fill(box(sx + 6, -99, 54, 2.4, 1), SHADE, true).lamp(sx + 33, -92, 112);
  s.fill(shape([sx + 6, -62], [sx + 32, -62], [sx + 28, -82], [sx + 10, -82]), CLAY);
  if (wide) {
    s.pendant(-214, top, -128, 25).pendant(214, top, -128, 25);
    s.fill(box(-250, -78, 20, 17, 3), NAVY).fill(leaf(-240, -76, -1.9, 26, 4), LEAF, true).fill(leaf(-240, -76, -1.2, 24, 4), LEAF_DARK, true);
    s.fill(box(196, -70, 44, 9, 2), OAK).fill(oval(208, -73, 6, 5, 10), CLAY, true).fill(oval(222, -73, 6, 5, 10), OCHRE, true);
  }
  return { x: wide ? 0 : -4, w: wide ? 340 : 230 };
};

const bedroom: Build = (s, hw, top, wide) => {
  s.curtain(-hw + 17, -hw + 47, top, BLUSH).curtain(hw - 47, hw - 17, top, BLUSH);
  s.fill(oval(0, 3, 132, 6), LINEN, true);
  s.fill(box(-94, -67, 188, 52, 13), OAK);
  s.fill(box(-86, -60, 82, 32, 8), css(mix(OAK, "#ffffff", 0.2)), true).fill(box(4, -60, 82, 32, 8), css(mix(OAK, "#ffffff", 0.2)), true);
  s.fill(box(-78, -52, 68, 22, 9), CREAM).fill(box(10, -52, 68, 22, 9), CREAM);
  s.fill(box(-30, -46, 60, 18, 7), CLAY);
  s.fill(box(-90, -34, 180, 28, 8), CREAM);
  s.fill(box(-91, -25, 182, 21, 6), NAVY);
  s.line([[-88, -14], [88, -14]], OCHRE, 2.4, true);
  for (const d of [-1, 1]) {
    s.fill(box(d * 124 - 21, -33, 42, 31, 3), WALNUT);
    s.line([[d * 124 - 15, -18], [d * 124 + 15, -18]], BRASS, 1.8, true);
    s.tableLamp(d * 124, -33, 0.95);
  }
  if (wide) s.print(-300, -160, 54, 70, CREAM, BLUSH).print(246, -160, 54, 70, CREAM, NAVY).plant(-270, 74, CREAM, 4).plant(276, 82, CLAY, 7);
  return { x: 0, w: wide ? 340 : 280 };
};

const drafting: Build = (s, hw, _top, wide) => {
  // sheets pinned up at the side
  const x = hw - 74;
  for (const [dx, y, w, h] of [[0, -164, 34, 44], [38, -158, 24, 32], [4, -114, 26, 34], [35, -120, 28, 40]] as const) {
    s.fill(box(x + dx, y, w, h), CREAM);
    s.line([[x + dx + 5, y + h * 0.7], [x + dx + 5, y + h * 0.35], [x + dx + w * 0.5, y + h * 0.16], [x + dx + w - 5, y + h * 0.35], [x + dx + w - 5, y + h * 0.7], [x + dx + 5, y + h * 0.7]], NAVY, 1.4, true);
  }
  s.plant(-(hw - 38), 96, CREAM, 14);
  // the long table and a stool for everyone
  for (const d of [-1, 1]) {
    s.line([[d * 84, -52], [d * 102, 0]], OAK, 4).line([[d * 84, -52], [d * 66, 0]], OAK, 4);
  }
  for (const sx of [-44, 0, 44]) {
    s.fill(box(sx - 14, -38, 28, 6, 3), CLAY);
    s.line([[sx - 9, -32], [sx - 13, 0]], BRASS, 2.4).line([[sx + 9, -32], [sx + 13, 0]], BRASS, 2.4);
  }
  s.fill(box(-126, -58, 252, 7, 2), css(mix(OAK, "#ffffff", 0.16)));
  // on it: a card model of a house, a roll of drawings, pencils
  s.fill(shape([-20, -59], [-20, -64], [-8, -70], [4, -64], [4, -59]), CREAM).fill(box(-11, -65, 6, 6), SHADE, true);
  s.fill(box(28, -63, 48, 5, 2.5), CREAM).fill(box(31, -67, 40, 4, 2), LINEN, true);
  for (const d of [-1, 1]) {
    const l = d * 106;
    s.fill(oval(l, -59, 8, 2, 10), BRASS, true);
    s.line([[l, -59], [l + d * 8, -66], [l - d * 6, -72]], BRASS, 2.4);
    s.fill(shape([l - d * 3, -76], [l - d * 10, -75], [l - d * 17, -67], [l - d * 3, -65]), SHADE);
    s.lamp(l - d * 11, -67, 92);
  }
  if (wide) s.fill(box(-296, -70, 92, 66, 3), WALNUT).fill(box(-290, -64, 80, 24, 1), css(mix(WALNUT, "#000000", 0.4)), true).fill(box(-290, -34, 80, 24, 1), css(mix(WALNUT, "#000000", 0.4)), true).print(-282, -164, 60, 76, CREAM, CLAY);
  return { x: wide ? 0 : -24, w: wide ? 340 : 256 };
};

const nook: Build = (s, hw, _top, wide) => {
  s.print(-hw + 26, -166, 42, 54, CREAM, CLAY).print(-hw + 26, -104, 42, 42, CREAM, LEAF_DARK);
  s.fill(oval(-8, 3, 128, 6), CLAY, true);
  // the deep chair and its stool
  const x = -36;
  s.fill(box(x - 46, -9, 6, 9), WALNUT, true).fill(box(x + 40, -9, 6, 9), WALNUT, true);
  s.fill(box(x - 42, -68, 84, 48, 15), css(mix(LEAF_DARK, "#ffffff", 0.12)));
  s.fill(box(x - 36, -42, 72, 22, 7), css(mix(LEAF, "#ffffff", 0.12)));
  s.fill(box(x - 54, -50, 22, 42, 9), LEAF_DARK).fill(box(x + 32, -50, 22, 42, 9), LEAF_DARK);
  s.fill(shape([x - 14, -61], [x + 13, -63], [x + 15, -41], [x - 12, -39]), OCHRE);
  // the side table, with tea and a book
  s.fill(box(48, -42, 46, 5, 2), BRASS).line([[71, -38], [71, -2]], BRASS, 3).fill(oval(71, -1, 15, 3, 14), BRASS, true);
  s.fill(box(54, -47, 24, 5, 1), CLAY, true).fill(box(56, -51, 20, 4, 1), CREAM, true).fill(box(80, -53, 10, 11, 3), CREAM, true);
  // the lamp that leans over
  const l = hw - 34;
  s.fill(oval(l, -1, 15, 3), BRASS, true);
  s.line([[l, -2], [l, -118], [l - 4, -134], [l - 14, -146], [l - 28, -149], [l - 38, -143]], BRASS, 3);
  s.fill([...arcPts(l - 42, -124, 21, Math.PI, TAU, 12), [l - 63, -124]], BRASS);
  s.fill(oval(l - 42, -123, 10, 4, 10), SHADE, true);
  s.lamp(l - 42, -118, 142);
  if (wide) s.plant(-(hw - 128), 100, CREAM, 10).fill(box(206, -48, 84, 44, 3), OAK).line([[248, -44], [248, -8]], WALNUT, 2).fill(box(222, -76, 12, 28, 4), NAVY).fill(box(246, -66, 20, 18, 3), CREAM);
  return { x: wide ? 0 : -6, w: wide ? 340 : 224 };
};

const BUILDS: Record<RoomKind, Build> = { living, dining, study, balcony, kitchen, bedroom, drafting, nook };

const made = new Map<string, Interior>();

/** A room's interior for its size: `hw` half its width, `top` the height of its ceiling (negative). */
export function interior(kind: RoomKind, hw: number, top: number, wide: boolean): Interior {
  const key = `${kind}:${hw}:${top}`;
  let known = made.get(key);
  if (!known) {
    const s = new Furnishing();
    const text = BUILDS[kind](s, hw, top, wide);
    known = { wall: WALLS[kind], floor: FLOORS[kind], ...(kind === "balcony" ? { open: true } : {}), shapes: s.shapes, lamps: s.lamps, text };
    made.set(key, known);
  }
  return known;
}

// ——— Which room a number gets ———

/** What a label counts, read in this order: "Happy homeowners" are people before they are homes. */
const SUITS: ReadonlyArray<readonly [RegExp, RoomKind]> = [
  [/review|star|rating|repeat|referr/i, "nook"],
  [/owner|famil|happ|satisf|smile/i, "dining"],
  [/year|award|since|founded|decade/i, "study"],
  [/cit(y|ies)|town|state|countr|location|place/i, "balcony"],
  [/sq|area|kitchen|feet|metre|meter/i, "kitchen"],
  [/room|bed|interior|space/i, "bedroom"],
  [/team|people|craft|staff|architect|designers/i, "drafting"],
  [/home|house|villa|flat|apartment|project|finish|deliver|site/i, "living"],
  [/client|customer|guest/i, "dining"],
];
const ORDER: readonly RoomKind[] = ["living", "dining", "study", "balcony", "kitchen", "bedroom", "drafting", "nook"];

/** A room for each label, in order; a room already given goes to the next one free. */
export function roomsFor(labels: readonly string[]): RoomKind[] {
  const out: RoomKind[] = [];
  for (const label of labels) {
    const suits = SUITS.find(([words, kind]) => words.test(label) && !out.includes(kind))?.[1];
    out.push(suits ?? ORDER.find((kind) => !out.includes(kind))!);
  }
  return out;
}

// ——— Painting ———

/** How far the back wall stands in from the cut: the sides, the ceiling, the floor. */
export const DEPTH = { x: 17, top: 11, floor: 22 };
/** Where the furniture stands, up from the floor's front edge. */
export const STAND = 9;

function paintShape(c: CanvasRenderingContext2D, s: Shape) {
  c.beginPath();
  poly(c, s.p);
  if (!s.fill) {
    c.strokeStyle = s.ink!;
    c.lineWidth = s.w ?? 2;
    c.stroke();
    return;
  }
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of s.p) {
    y0 = Math.min(y0, p[1]!);
    y1 = Math.max(y1, p[1]!);
  }
  c.closePath();
  c.fillStyle = vGrad(c, y0, Math.max(y1, y0 + 1), [
    [0, shade(s.fill, "#fff3d6", 0.14)],
    [1, shade(s.fill, "#0b0a12", 0.2)],
  ]);
  c.fill();
}
/** A colour moved towards another; css() colours come as "rgba(…)" and are read back. */
function shade(col: string, to: Colour, k: number): string {
  const from: Colour = col.startsWith("#") ? col : (col.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  return css(mix(from, to, k));
}

/** The city at dusk, for the balcony: a warm horizon, towers and their windows. */
function dusk(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = vGrad(c, 0, h, [
    [0, "#2c2347"],
    [0.45, "#573558"],
    [0.72, "#a4544f"],
    [0.9, "#d98a54"],
    [1, "#e6a765"],
  ]);
  c.fillRect(0, 0, w, h);
  const r = mulberry32(77);
  // low enough to leave the sky behind the words clear
  for (const [far, base] of [[0.35, 26], [0, 8]] as const) {
    for (let x = -10; x < w; ) {
      const bw = 16 + r() * 26;
      const bh = base + r() * r() * 34 + 20;
      c.fillStyle = css(mix("#2b1f3d", "#8a4a55", far));
      c.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 6; wy < h - 8; wy += 7) for (let wx = x + 4; wx < x + bw - 4; wx += 6) if (r() < 0.42) {
        c.fillStyle = rgba("#ffd793", 0.3 + 0.45 * r());
        c.fillRect(wx, wy, 2.6, 3.4);
      }
      x += bw + r() * 5;
    }
  }
}

/** The finished room, painted once: w × h in the room's own units, its lamps lit. */
export function paintRoom(kind: RoomKind, room: Interior, w: number, h: number, res: number): HTMLCanvasElement {
  return layer(
    `milestones:${kind}:${Math.round(w)}x${Math.round(h)}@${res}`,
    w,
    h,
    (c) => {
      const { x: dx, top, floor } = DEPTH;
      const quad = (fill: string | CanvasGradient, ...pts: Pt[]) => {
        c.fillStyle = fill;
        c.beginPath();
        poly(c, pts, true);
        c.fill();
      };
      const { wall } = room;
      c.lineCap = "round";
      c.lineJoin = "round";
      // the back wall, or the evening beyond it
      c.save();
      c.beginPath();
      c.rect(dx - 0.5, top - 0.5, w - 2 * dx + 1, h - top - floor + 1);
      c.clip();
      c.translate(dx, top);
      if (room.open) dusk(c, w - 2 * dx, h - top - floor);
      else {
        c.fillStyle = vGrad(c, 0, h - top - floor, [
          [0, css(mix(wall, "#ffd9a0", 0.06))],
          [1, css(mix(wall, "#0b0a12", 0.24))],
        ]);
        c.fillRect(0, 0, w - 2 * dx, h - top - floor);
      }
      c.translate(-dx, -top);
      // the lamps' light on it
      c.globalCompositeOperation = "lighter";
      for (const l of room.lamps) glow(c, w / 2 + l.x, h - STAND + l.y, l.r, "#ffb35e", room.open ? 0.22 : 0.36);
      c.globalCompositeOperation = "source-over";
      c.restore();
      // the sides, the ceiling and the floor, running back from the cut
      quad(css(mix(wall, "#07070d", 0.42)), [0, 0], [dx, top], [dx, h - floor], [0, h]);
      quad(css(mix(wall, "#07070d", 0.3)), [w, 0], [w - dx, top], [w - dx, h - floor], [w, h]);
      quad(css(mix("#f0dfc2", wall, 0.45)), [0, 0], [w, 0], [w - dx, top], [dx, top]);
      quad(
        vGrad(c, h - floor, h, [
          [0, css(mix(room.floor, "#0b0a12", 0.42))],
          [1, room.floor],
        ]),
        [dx, h - floor],
        [w - dx, h - floor],
        [w, h],
        [0, h],
      );
      c.strokeStyle = rgba("#2a160a", 0.32);
      c.lineWidth = 1;
      c.beginPath();
      const boards = Math.round(w / 34);
      for (let i = 1; i < boards; i++) {
        const k = i / boards;
        c.moveTo(dx + (w - 2 * dx) * k, h - floor);
        c.lineTo(w * k, h);
      }
      c.stroke();
      if (!room.open) {
        c.fillStyle = css(mix("#f0dfc2", wall, 0.5));
        c.fillRect(dx, h - floor - 5, w - 2 * dx, 5);
      }
      // the furniture, on its own shadow
      c.translate(w / 2, h - STAND);
      pool(c, 0, 3, Math.min(150, w * 0.38), 9, "#0a0509", 0.55);
      for (const s of room.shapes) paintShape(c, s);
      // the lamps themselves
      c.globalCompositeOperation = "lighter";
      for (const l of room.lamps) {
        glow(c, l.x, l.y, l.r * 0.62, "#ffb35e", 0.3);
        glow(c, l.x, l.y, 26, "#ffe9bd", 0.55);
      }
      c.globalCompositeOperation = "source-over";
      grain(c, 7, 19);
    },
    res,
  );
}
