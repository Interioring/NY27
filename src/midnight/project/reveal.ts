/**
 * Before & After: the post every interior designer shares. A photo card shows one room in
 * one-point perspective, twice: BEFORE, bare cement under a bare bulb, a ladder, paint tins, a
 * dust sheet, and the year chalked on the wall ("2026"); AFTER, limewash, oak herringbone, an
 * olive sofa, a paper globe, and the year in brushed-brass letters ("2027"). Each hour the
 * slider is dragged one stop right, uncovering AFTER; the twelfth drag, at midnight, crosses the
 * last digit, so the 6 becomes a 7 by the wipe itself. Then the slider glides off, the lamps
 * come on and the room warms. A studio's logo is mounted on the wall, on a brass-edged plate,
 * where the year was.
 *
 * The film paints its own night, stars and all, to every edge of the canvas. The room is painted
 * once into cached textures (BEFORE under its bulb, AFTER at dusk and lit), and each frame only
 * wipes between them.
 */
import {
  E,
  FONT_DISPLAY,
  FONT_HAND,
  FONT_UI,
  HOURS,
  INTRO,
  TAU,
  additive,
  appear,
  drawArt,
  glow,
  ground,
  hGrad,
  hour,
  layer,
  lerp,
  lit,
  logoBox,
  mix,
  motes,
  mulberry32,
  night,
  poly,
  prepareOne,
  rgba,
  rr,
  seg,
  vGrad,
  yearLeft,
  type LogoArt,
  type Room,
  type RoomEnv,
  type Stops,
} from "./kit.ts";

type Ctx = CanvasRenderingContext2D;
type XY = readonly [number, number];
type XYZ = readonly [number, number, number];
type Poly = readonly XY[];
type Paint = string | CanvasGradient;

/** The film's own night, and the twelve dots under the card: dim until their hour, then lit gold. */
const NIGHT_TOP = "#08090e";
const NIGHT_FOOT = "#15151b";
const DOT = "#f4efe7";
const DOT_LIT = "#ffd27e";
const DOT_GLOW = "#ffb24a";

// ——— The card, and the room inside it ———

const X0 = 80;
const Y0 = 230;
const CW = 920;
const CH = 820;
const X1 = X0 + CW;
const Y1 = Y0 + CH;
const CR = 30;
/** The room's textures are painted at this share of their size. */
const RES = 0.8;
// the vanishing point, and frame units per metre at 1 m depth
const VX = 540;
const VY = 590;
const FL = 725;
/** World (metres; X right, Y down from eye height 1.2 m, Z away) to frame units. */
const P = (X: number, Y: number, Z: number): XY => [VX + (FL * X) / Z, VY + (FL * Y) / Z];
/** Frame units per metre at depth Z. */
const S = (Z: number) => FL / Z;
const W3 = (pts: readonly XYZ[]): XY[] => pts.map(([X, Y, Z]) => P(X, Y, Z));
// walls at X ±2, floor Y 1.2, ceiling Y -1.6, back wall Z 5
const CEIL: Poly = [[250, 358], [90, 230], [990, 230], [830, 358]];
const BACK: Poly = [[250, 358], [830, 358], [830, 764], [250, 764]];
const FLOOR: Poly = [[250, 764], [80, 866], [80, 1050], [1000, 1050], [1000, 866], [830, 764]];
const LWALL: Poly = [[250, 358], [90, 230], [80, 230], [80, 866], [250, 764]];
const RWALL: Poly = [[830, 358], [990, 230], [1000, 230], [1000, 866], [830, 764]];
// the window in the left wall: the opening, the glass set back in it, the reveals
const WO = W3([[-2, -1.2, 4.6], [-2, -1.2, 3.4], [-2, 0.7, 3.4], [-2, 0.7, 4.6]]);
const GLASS = W3([[-2.12, -1.2, 4.6], [-2.12, -1.2, 3.4], [-2.12, 0.7, 3.4], [-2.12, 0.7, 4.6]]);
const SILL = W3([[-2, 0.7, 4.6], [-2.12, 0.7, 4.6], [-2.12, 0.7, 3.4], [-2, 0.7, 3.4]]);
const HEAD = W3([[-2, -1.2, 4.6], [-2.12, -1.2, 4.6], [-2.12, -1.2, 3.4], [-2, -1.2, 3.4]]);
const JAMB = W3([[-2, -1.2, 4.6], [-2.12, -1.2, 4.6], [-2.12, 0.7, 4.6], [-2, 0.7, 4.6]]);
// the year on the back wall, the floor lamp's shade, and the bulb / paper globe (x, y, radius) in front of it
const YEAR = { x: 540, base: 560, size: 158 };
const LAMP: XY = [803, 542];
const GLOBE = [540, 337, 57] as const;

// ——— Small drawing helpers ———

function path(c: Ctx, pts: Poly) {
  c.beginPath();
  poly(c, pts, true);
}
function fillP(c: Ctx, pts: Poly, st: Paint) {
  path(c, pts);
  c.fillStyle = st;
  c.fill();
}
/** A face filled and outlined in its own colour, so the faces of a solid meet without a hairline. */
function softP(c: Ctx, pts: Poly, st: Paint, w = 5) {
  path(c, pts);
  c.fillStyle = st;
  c.fill();
  c.strokeStyle = st;
  c.lineWidth = w;
  c.lineJoin = "round";
  c.stroke();
}
function line(c: Ctx, a: XY, b: XY, st: Paint, w: number) {
  c.beginPath();
  c.moveTo(a[0], a[1]);
  c.lineTo(b[0], b[1]);
  c.strokeStyle = st;
  c.lineWidth = w;
  c.stroke();
}
function ell(c: Ctx, x: number, y: number, rx: number, ry: number, st: Paint) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  c.fillStyle = st;
  c.fill();
}
/** A soft round light or shade: full at its heart, gone at r. */
function radial(c: Ctx, x: number, y: number, r: number, col: string, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function oval(c: Ctx, x: number, y: number, rx: number, ry: number, col: string, a = 1) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  radial(c, 0, 0, rx, col, a);
  c.restore();
}
/** A lamp's reach: full at the source, easing off (softer than linear, gentler than 1/d²). */
function reach(c: Ctx, x: number, y: number, r: number, col: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, 1));
  g.addColorStop(0.35, rgba(col, 0.66));
  g.addColorStop(0.7, rgba(col, 0.26));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function reachOval(c: Ctx, x: number, y: number, rx: number, ry: number, col: string) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  reach(c, 0, 0, rx, col);
  c.restore();
}
/** Lays a fill (a gradient, usually) over one shape. */
function shadeP(c: Ctx, pts: Poly, st: Paint) {
  c.save();
  path(c, pts);
  c.clip();
  c.fillStyle = st;
  c.fillRect(X0, Y0, CW, CH);
  c.restore();
}
/** Soft blots of colour over a shape. */
function clouds(c: Ctx, pts: Poly, n: number, cols: readonly string[], seed: number, r0: number, r1: number, a0: number, a1: number) {
  c.save();
  path(c, pts);
  c.clip();
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const x = X0 + r() * CW;
    const y = Y0 + r() * CH;
    const rad = r0 + r() * (r1 - r0);
    radial(c, x, y, rad, cols[Math.floor(r() * cols.length)], a0 + r() * (a1 - a0));
  }
  c.restore();
}
/** Grit: tiny squares over a shape. */
function speckle(c: Ctx, pts: Poly, n: number, cols: readonly string[], seed: number, s0: number, s1: number, a0: number, a1: number) {
  c.save();
  path(c, pts);
  c.clip();
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const x = X0 + r() * CW;
    const y = Y0 + r() * CH;
    const s = s0 + r() * (s1 - s0);
    c.fillStyle = rgba(cols[Math.floor(r() * cols.length)], a0 + r() * (a1 - a0));
    c.fillRect(x, y, s, s);
  }
  c.restore();
}
/** A trowel's or a brush's arcs over a shape. */
function strokes(c: Ctx, pts: Poly, n: number, cols: readonly string[], seed: number, w0: number, w1: number, a0: number, a1: number) {
  c.save();
  path(c, pts);
  c.clip();
  const r = mulberry32(seed);
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = X0 + r() * CW;
    const y = Y0 + r() * CH;
    const rad = 40 + r() * 120;
    const start = r() * TAU;
    c.strokeStyle = rgba(cols[Math.floor(r() * cols.length)], a0 + r() * (a1 - a0));
    c.lineWidth = w0 + r() * (w1 - w0);
    c.beginPath();
    c.arc(x, y, rad, start, start + 0.5 + r() * 0.9);
    c.stroke();
  }
  c.restore();
}

let fontState: "n" | "f" = "n";
/** "f" once Bodoni Moda and Architects Daughter are in (the textures keyed on it are painted again, once), else "n". */
function fontsReady() {
  if (fontState === "f") return fontState;
  try {
    if (document.fonts.check('700 100px "Bodoni Moda"') && document.fonts.check('400 100px "Architects Daughter"')) fontState = "f";
  } catch {
    // not yet
  }
  return fontState;
}
/** Canvas pixels per frame unit on a texture being painted (shadows don't follow the transform); 1 where there's no matrix (the tests' stand-in canvas). */
const pxOf = (c: Ctx) => c.getTransform()?.a ?? 1;
/** A canvas the size of the one being painted, mapped the same way. */
function twin(c: Ctx): Ctx | null {
  const cv = document.createElement("canvas");
  cv.width = c.canvas.width;
  cv.height = c.canvas.height;
  const t = cv.getContext("2d");
  t?.setTransform(c.getTransform());
  return t;
}
/** Draws a texture of the card's size over the whole of the one being painted. */
function stamp(c: Ctx, cv: HTMLCanvasElement) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(cv, 0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}
/** Lights the texture being painted: a light map painted on its twin, multiplied over it. */
function lightMap(c: Ctx, paint: (l: Ctx) => void) {
  const l = twin(c);
  if (!l) return;
  paint(l);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "multiply";
  c.drawImage(l.canvas, 0, 0);
  c.restore();
}
/** In a light map, the window's glass keeps its own light. */
function glassLight(l: Ctx, col: string) {
  l.save();
  path(l, WO);
  l.clip();
  fillP(l, GLASS, col);
  l.restore();
}
/** Paints a sprite's shape, flat in one light, into a light map (so it is lit as one thing). */
function silhouette(l: Ctx, sprite: HTMLCanvasElement, st: Paint) {
  const t = twin(l);
  if (!t) return;
  stamp(t, sprite);
  t.globalCompositeOperation = "source-in";
  t.fillStyle = st;
  t.fillRect(X0, Y0, CW, CH);
  l.save();
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.drawImage(t.canvas, 0, 0);
  l.restore();
}

// ——— The year's metrics: the chalk digits sit where the brass ones do ———

interface YearMetrics {
  left: number;
  right: number;
  /** Each digit's left edge and width. */
  cells: ReadonlyArray<readonly [number, number]>;
  /** Where the slider stops at each hour. */
  stops: readonly number[];
  /** Where it waits for the first. */
  from: number;
}
const metrics = new Map<string, YearMetrics>();
function yearMetrics(c: Ctx): YearMetrics {
  const key = fontsReady();
  const known = metrics.get(key);
  if (known) return known;
  c.save();
  c.font = `700 ${YEAR.size}px ${FONT_DISPLAY}`;
  const w2 = c.measureText("2").width;
  const w0 = c.measureText("0").width;
  const w7 = c.measureText("7").width;
  c.restore();
  const total = w2 + w0 + w2 + w7;
  const left = YEAR.x - total / 2;
  const cells = [[left, w2], [left + w2, w0], [left + w2 + w0, w2], [left + 2 * w2 + w0, w7]] as const;
  // where the slider stops: eleven even steps up to the last digit, the twelfth just past it
  const from = 104;
  const to = cells[3][0] - 26;
  const stops: number[] = [];
  for (let i = 1; i <= 11; i++) stops.push(from + ((to - from) * i) / 11);
  stops.push(left + total + 46);
  const m = { left, right: left + total, cells, stops, from };
  metrics.set(key, m);
  return m;
}

// ——— The shells: ceiling, walls, floor ———

/** Where the planes meet: a little shade either side of each corner, and the corner's line. */
function corners(c: Ctx, a: number) {
  const dark = (k: number) => `rgba(10,6,2,${k * a})`;
  const clear = "rgba(10,6,2,0)";
  shadeP(c, FLOOR, vGrad(c, 764, 806, [[0, dark(0.32)], [1, clear]]));
  shadeP(c, BACK, vGrad(c, 764, 728, [[0, dark(0.2)], [1, clear]]));
  shadeP(c, BACK, vGrad(c, 358, 384, [[0, dark(0.16)], [1, clear]]));
  shadeP(c, BACK, hGrad(c, 250, 284, [[0, dark(0.2)], [1, clear]]));
  shadeP(c, BACK, hGrad(c, 830, 796, [[0, dark(0.2)], [1, clear]]));
  shadeP(c, LWALL, hGrad(c, 250, 222, [[0, dark(0.16)], [1, clear]]));
  shadeP(c, RWALL, hGrad(c, 830, 858, [[0, dark(0.16)], [1, clear]]));
  shadeP(c, CEIL, vGrad(c, 358, 336, [[0, dark(0.18)], [1, clear]]));
  c.strokeStyle = dark(0.28);
  c.lineWidth = 1.4;
  c.beginPath();
  poly(c, [[90, 230], [250, 358], [830, 358], [990, 230]]);
  poly(c, [[80, 866], [250, 764], [830, 764], [1000, 866]]);
  c.moveTo(250, 358);
  c.lineTo(250, 764);
  c.moveTo(830, 358);
  c.lineTo(830, 764);
  c.stroke();
}

/** Cracks in the screed. */
const CRACKS: readonly Poly[] = [
  [[300, 1050], [334, 1004], [328, 970], [362, 936], [354, 905]],
  [[700, 868], [742, 884], [760, 920], [812, 936]],
  [[455, 820], [486, 832], [500, 858]],
];

function shellBefore(c: Ctx) {
  // the slab, with its formwork board marks and tie holes
  fillP(c, CEIL, "#7c7e7b");
  clouds(c, CEIL, 36, ["#5d5f5c", "#9b9d99"], 11, 30, 110, 0.05, 0.16);
  c.save();
  path(c, CEIL);
  c.clip();
  for (let X = -2.5; X <= 2.5; X += 0.27) line(c, P(X, -1.6, 5), P(X, -1.6, 2.4), "rgba(36,38,40,0.24)", 1.5);
  const r = mulberry32(5);
  for (let i = 0; i < 14; i++) {
    const p = P(-2 + r() * 4, -1.6, 3.3 + r() * 1.6);
    ell(c, p[0], p[1], 3, 1.6, "rgba(30,30,32,0.45)");
  }
  c.restore();
  // cement walls: mottled, trowelled, speckled
  fillP(c, BACK, "#9c9d99");
  fillP(c, LWALL, "#8e8f8b");
  fillP(c, RWALL, "#969793");
  for (const [w, seed] of [[BACK, 12], [LWALL, 13], [RWALL, 14]] as const) {
    clouds(c, w, 60, ["#6e6f6b", "#bdbdb6", "#8b8577"], seed, 18, 120, 0.05, 0.17);
    strokes(c, w, 40, ["#6a6b67", "#c4c4be"], seed + 40, 1, 2.2, 0.07, 0.16);
    speckle(c, w, 900, ["#5a5b58", "#cfcfc9"], seed + 80, 0.8, 2.4, 0.08, 0.3);
  }
  // a screed floor: patches, a damp stain, cracks, dust
  fillP(c, FLOOR, "#8c8981");
  clouds(c, FLOOR, 70, ["#69655e", "#aaa69c", "#7c7266"], 15, 26, 150, 0.06, 0.2);
  speckle(c, FLOOR, 1400, ["#57544e", "#bcb8ae"], 19, 0.8, 2.6, 0.08, 0.3);
  c.save();
  path(c, FLOOR);
  c.clip();
  oval(c, 640, 960, 120, 34, "#4c4943", 0.35);
  c.strokeStyle = "rgba(38,35,31,0.5)";
  c.lineWidth = 1.3;
  for (const crack of CRACKS) {
    c.beginPath();
    poly(c, crack);
    c.stroke();
  }
  c.restore();
  shadeP(c, LWALL, hGrad(c, 250, 80, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.24)"]]));
  shadeP(c, RWALL, hGrad(c, 830, 1000, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.18)"]]));
  shadeP(c, CEIL, vGrad(c, 358, 230, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.2)"]]));
  shadeP(c, FLOOR, vGrad(c, 764, 1050, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.2)"]]));
  corners(c, 1);
}

/** Oak herringbone, plank by plank, in the floor's perspective. */
function herringbone(c: Ctx) {
  const L = 0.7;
  const Wd = 0.12;
  const k = Math.SQRT1_2;
  const r = mulberry32(77);
  const tones = ["#b98a55", "#c39563", "#ad7c48", "#b4844f", "#c99d6b", "#a8763f", "#bf9059"];
  c.save();
  path(c, FLOOR);
  c.clip();
  c.fillStyle = "#9c6f3f";
  c.fillRect(X0, 740, CW, Y1 - 740);
  const planks: XY[][] = [];
  for (let b = -6; b <= 6; b++)
    for (let a = -8; a <= 46; a++) {
      const p0 = a * Wd + b * L;
      const q0 = a * Wd - b * L;
      planks.push(
        [[p0, q0], [p0 + L, q0], [p0 + L, q0 + Wd], [p0, q0 + Wd]],
        [[p0 + L, q0 + Wd - L], [p0 + L + Wd, q0 + Wd - L], [p0 + L + Wd, q0 + Wd], [p0 + L, q0 + Wd]],
      );
    }
  for (const pl of planks) {
    // the pattern's (p, q), turned 45°, to the floor's (X, Z)
    const uv = pl.map(([p, q]): XY => [(p - q) * k, (p + q) * k]);
    const ok = uv.every((p) => p[1] > 0.9) && uv.some((p) => p[1] < 5.05 && Math.abs(p[0]) < 2.1);
    if (!ok) continue;
    const pts = uv.map((p) => P(p[0], 1.2, p[1]));
    fillP(c, pts, tones[Math.floor(r() * tones.length)]);
    // grain along the plank
    const g = 0.25 + r() * 0.5;
    c.strokeStyle = `rgba(90,55,25,${0.12 + r() * 0.1})`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(lerp(pts[0][0], pts[3][0], g), lerp(pts[0][1], pts[3][1], g));
    c.lineTo(lerp(pts[1][0], pts[2][0], g), lerp(pts[1][1], pts[2][1], g));
    c.stroke();
    c.strokeStyle = "rgba(70,40,15,0.42)";
    c.lineWidth = 0.9;
    path(c, pts);
    c.stroke();
  }
  c.restore();
}

function shellAfter(c: Ctx) {
  fillP(c, CEIL, "#e4dbcf");
  clouds(c, CEIL, 20, ["#d1c6b6", "#f1ebe1"], 21, 40, 140, 0.08, 0.2);
  // limewash: cloudy, brushed in broad arcs
  fillP(c, BACK, "#d5c2a6");
  fillP(c, LWALL, "#cbb698");
  fillP(c, RWALL, "#d1bea1");
  for (const [w, seed] of [[BACK, 22], [LWALL, 23], [RWALL, 24]] as const) {
    clouds(c, w, 55, ["#c1aa8a", "#e6d7c0", "#cdb291"], seed, 40, 170, 0.08, 0.22);
    strokes(c, w, 34, ["#c0a888", "#ebdecb"], seed + 40, 14, 34, 0.035, 0.07);
    speckle(c, w, 300, ["#a8916f", "#efe4d2"], seed + 80, 0.8, 1.8, 0.05, 0.14);
  }
  herringbone(c);
  // the floor's satin finish catches the window
  shadeP(c, FLOOR, vGrad(c, 764, 1050, [[0, "rgba(255,240,215,0.1)"], [0.4, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.22)"]]));
  // skirting, back and sides
  fillP(c, [[250, 751], [830, 751], [830, 764], [250, 764]], "#c9b393");
  line(c, [250, 751], [830, 751], "rgba(255,246,228,0.6)", 1.2);
  c.save();
  path(c, LWALL);
  c.clip();
  fillP(c, W3([[-2, 1.11, 5], [-2, 1.11, 2.6], [-2, 1.2, 2.6], [-2, 1.2, 5]]), "#bea786");
  c.restore();
  c.save();
  path(c, RWALL);
  c.clip();
  fillP(c, W3([[2, 1.11, 5], [2, 1.11, 2.6], [2, 1.2, 2.6], [2, 1.2, 5]]), "#c4ae8d");
  c.restore();
  shadeP(c, LWALL, hGrad(c, 250, 80, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.16)"]]));
  shadeP(c, RWALL, hGrad(c, 830, 1000, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.12)"]]));
  shadeP(c, CEIL, vGrad(c, 358, 230, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.14)"]]));
  // the cove's shadow gap, where the light hides
  fillP(c, [[250, 358], [830, 358], [830, 363], [250, 363]], "rgba(60,44,28,0.38)");
  corners(c, 0.85);
}

// ——— The window ———

/** The night outside: sky, stars, a crescent moon, the far city's lit windows. */
function outside(c: Ctx) {
  c.save();
  path(c, WO);
  c.clip();
  path(c, GLASS);
  c.clip();
  c.fillStyle = vGrad(c, 330, 740, [[0, "#18223d"], [0.62, "#33416a"], [1, "#56608a"]]);
  c.fillRect(80, 320, 170, 430);
  let r = mulberry32(31);
  for (let i = 0; i < 30; i++) {
    c.fillStyle = rgba("#fff4dc", 0.25 + r() * 0.55);
    const s = 1.2 + r() * 1.4;
    c.fillRect(100 + r() * 120, 345 + r() * 260, s, s);
  }
  // a crescent moon
  ell(c, 172, 438, 15, 15, "#f6ecd2");
  ell(c, 178, 433, 13, 13, "#1e2944");
  radial(c, 170, 440, 46, "#f6ecd2", 0.16);
  // the city, far off
  let bx = 92;
  r = mulberry32(32);
  while (bx < 230) {
    const bw = 10 + r() * 16;
    const bh = 22 + r() * 60;
    const top = 702 - bh;
    c.fillStyle = "#121a2e";
    c.fillRect(bx, top, bw, 60 + bh);
    for (let y = top + 5; y < 700; y += 7)
      for (let x = bx + 2; x < bx + bw - 2; x += 5)
        if (r() < 0.22) {
          c.fillStyle = rgba("#ffcf86", 0.5 + r() * 0.4);
          c.fillRect(x, y, 1.8, 2.2);
        }
    bx += bw + 1;
  }
  c.restore();
}
/** The opening's depth: jamb, sill and head. */
function reveals(c: Ctx, jamb: string, sill: string, head: string) {
  c.save();
  path(c, WO);
  c.clip();
  fillP(c, JAMB, jamb);
  fillP(c, SILL, sill);
  fillP(c, HEAD, head);
  c.restore();
}
/** A line on the glass between two (Y, Z) points. */
function glassLine(c: Ctx, a: XY, b: XY, st: string, w: number) {
  c.save();
  path(c, WO);
  c.clip();
  line(c, P(-2.12, a[0], a[1]), P(-2.12, b[0], b[1]), st, w);
  c.restore();
}
function windowBefore(c: Ctx) {
  outside(c);
  reveals(c, "#8c8d89", "#a3a39e", "#6d6e6b");
  // a raw aluminium frame, still in its tape
  c.save();
  path(c, WO);
  c.clip();
  c.strokeStyle = "#c4c8cc";
  c.lineWidth = 3;
  path(c, GLASS);
  c.stroke();
  c.restore();
  glassLine(c, [-1.2, 4.0], [0.7, 4.0], "#b9bdc1", 4);
  // masking tape across each pane, an X
  for (const [za, zb] of [[4.58, 4.02], [3.98, 3.42]])
    for (const [z0, z1] of [[za, zb], [zb, za]]) {
      const a = P(-2.11, -1.17, z0);
      const b = P(-2.11, 0.67, z1);
      c.save();
      path(c, WO);
      c.clip();
      c.lineCap = "butt";
      line(c, a, b, "rgba(226,212,178,0.9)", 7);
      line(c, a, b, "rgba(250,240,214,0.35)", 2);
      c.restore();
    }
}
function windowAfter(c: Ctx) {
  outside(c);
  reveals(c, "#d4c0a3", "#e7e0d3", "#b9a689");
  // black steel, two by three panes
  c.save();
  path(c, WO);
  c.clip();
  c.strokeStyle = "#1c1c1e";
  c.lineWidth = 6;
  path(c, GLASS);
  c.stroke();
  c.restore();
  glassLine(c, [-1.2, 4.0], [0.7, 4.0], "#1c1c1e", 5);
  glassLine(c, [-0.56, 4.6], [-0.56, 3.4], "#1c1c1e", 4);
  glassLine(c, [0.08, 4.6], [0.08, 3.4], "#1c1c1e", 4);
  // a marble sill's front edge
  c.save();
  path(c, WO);
  c.clip();
  line(c, P(-2, 0.7, 4.6), P(-2, 0.7, 3.4), "rgba(255,255,255,0.5)", 1.4);
  c.restore();
}
function curtains(c: Ctx) {
  // floor-length linen sheers, gathered either side of the window: [from Z, to Z, folds]
  for (const [z0, z1, n] of [[4.88, 4.43, 7], [3.6, 3.1, 9]])
    for (let i = 0; i < n; i++) {
      const za = lerp(z0, z1, i / n);
      const zb = lerp(z0, z1, (i + 1) / n);
      const q = W3([[-1.93, -1.36, za], [-1.93, -1.36, zb], [-1.93, 1.19, zb], [-1.93, 1.19, za]]);
      const a = i % 2 ? 0.5 : 0.68;
      fillP(c, q, hGrad(c, q[0][0], q[1][0], [[0, rgba("#efe6d6", a * 0.72)], [0.5, rgba("#f6eee2", a)], [1, rgba("#efe6d6", a * 0.72)]]));
    }
  // the rod
  line(c, P(-1.93, -1.38, 4.95), P(-1.93, -1.38, 3.02), "#7d5f39", 3.5);
}

// ——— BEFORE: the site ———

function wallWorks(c: Ctx) {
  // chases cut for the wiring, the boxes waiting for their sockets
  const gx = P(-1.62, 0, 5)[0];
  fillP(c, [[gx - 4, 360], [gx + 4, 360], [gx + 4, 585], [gx - 4, 585]], "#6e6e6a");
  line(c, [gx + 4, 360], [gx + 4, 585], "rgba(220,220,214,0.4)", 1.2);
  const hy = P(0, 0.88, 5)[1];
  fillP(c, [[322, hy - 4], [790, hy - 4], [790, hy + 4], [322, hy + 4]], "#6e6e6a");
  line(c, [322, hy - 4], [790, hy - 4], "rgba(220,220,214,0.4)", 1.2);
  [[gx, 592], [322, hy], [784, hy]].forEach(([x, y], i) => {
    fillP(c, [[x - 7.5, y - 7.5], [x + 7.5, y - 7.5], [x + 7.5, y + 7.5], [x - 7.5, y + 7.5]], "#33312d");
    c.lineWidth = 1.6;
    c.lineCap = "round";
    ["#b84a3a", "#2b2b2b", "#c9b24a"].forEach((col, j) => {
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(x - 3 + j * 3, y);
      c.bezierCurveTo(x - 10 + j * 8, y + 12, x + 6 - j * 6, y + 16, x - 4 + j * 6, y + 22 + (i === 0 ? 6 : 0));
      c.stroke();
    });
  });
  // conduit along the right wall to the board
  [-1.27, -1.2].forEach((Y, i) => {
    line(c, P(1.99, Y, 5), P(1.99, Y, 2.6), "#aeb1ae", 5 - i);
    line(c, P(1.99, Y - 0.015, 5), P(1.99, Y - 0.015, 2.6), "rgba(235,238,235,0.6)", 1.2);
  });
  line(c, P(1.99, -1.2, 4.12), P(1.99, -0.8, 4.12), "#aeb1ae", 5);
  // the distribution board, not yet closed
  fillP(c, W3([[1.92, -0.8, 3.92], [2, -0.8, 3.92], [2, -0.28, 3.92], [1.92, -0.28, 3.92]]), "#7f8386");
  fillP(c, W3([[1.92, -0.28, 4.32], [1.92, -0.28, 3.92], [2, -0.28, 3.92], [2, -0.28, 4.32]]), "#6d7174");
  fillP(c, W3([[1.92, -0.8, 4.32], [1.92, -0.8, 3.92], [1.92, -0.28, 3.92], [1.92, -0.28, 4.32]]), "#a9adb0");
  path(c, W3([[1.92, -0.74, 4.27], [1.92, -0.74, 3.97], [1.92, -0.34, 3.97], [1.92, -0.34, 4.27]]));
  c.strokeStyle = "rgba(40,44,48,0.5)";
  c.lineWidth = 1.4;
  c.stroke();
  const tri = P(1.92, -0.62, 4.12);
  c.beginPath();
  c.moveTo(tri[0], tri[1] - 9);
  c.lineTo(tri[0] + 7, tri[1] + 5);
  c.lineTo(tri[0] - 7, tri[1] + 5);
  c.closePath();
  c.fillStyle = "#e2b93b";
  c.fill();
  c.lineWidth = 1.6;
  c.lineCap = "round";
  ["#b84a3a", "#2b2b2b", "#4a7a3a"].forEach((col, j) => {
    const a = P(1.95, -0.28, 4.22 - j * 0.07);
    const b = P(1.95, 0.05 + j * 0.05, 4.3 - j * 0.1);
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.quadraticCurveTo(a[0] - 8, (a[1] + b[1]) / 2, b[0], b[1]);
    c.stroke();
  });
  // chalk: a level line at one metre, socket marks
  c.save();
  c.strokeStyle = "rgba(236,234,226,0.62)";
  c.lineWidth = 2.2;
  c.setLineDash([16, 9]);
  const ly = P(0, 0.2, 5)[1];
  c.beginPath();
  c.moveTo(262, ly);
  c.lineTo(818, ly + 2);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = "rgba(236,234,226,0.7)";
  c.font = `400 23px ${FONT_HAND}`;
  c.textAlign = "left";
  c.fillText("+1000 FFL", 322, ly - 12);
  c.lineWidth = 2;
  for (const x of [350, 756]) {
    const y = hy - 22;
    c.beginPath();
    c.moveTo(x - 7, y - 7);
    c.lineTo(x + 7, y + 7);
    c.moveTo(x + 7, y - 7);
    c.lineTo(x - 7, y + 7);
    c.stroke();
  }
  c.restore();
}
/** A smooth closed shape through points (curving through the midpoints). */
function smooth(c: Ctx, pts: Poly) {
  const n = pts.length;
  const mid = (i: number): XY => {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  c.beginPath();
  const s = mid(n - 1);
  c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) {
    const e = mid(i);
    c.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]);
  }
  c.closePath();
}
function tape(c: Ctx) {
  // the plan, in painter's tape on the screed: where the rug will lie, as (X, Z) strips
  const xs = 1.35;
  const zf = 2.75;
  const zb = 4.55;
  const w = 0.024;
  const strips: readonly Poly[] = [
    [[-xs - w, zf - w], [xs + w, zf - w], [xs + w, zf + w], [-xs - w, zf + w]],
    [[-xs - w, zb - w], [xs + w, zb - w], [xs + w, zb + w], [-xs - w, zb + w]],
    [[-xs - w, zf - w], [-xs + w, zf - w], [-xs + w, zb + w], [-xs - w, zb + w]],
    [[xs - w, zf - w], [xs + w, zf - w], [xs + w, zb + w], [xs - w, zb + w]],
  ];
  strips.forEach((s, i) => fillP(c, s.map(([X, Z]) => P(X, 1.2, Z)), i ? "rgba(84,124,170,0.88)" : "rgba(92,134,182,0.92)"));
  // and its size, chalked inside the front edge (squashed to lie on the floor)
  const p = P(-0.25, 1.2, 3.0);
  c.save();
  c.translate(p[0], p[1]);
  c.scale(1, 0.4);
  c.font = `400 38px ${FONT_HAND}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "rgba(232,230,222,0.6)";
  c.fillText("RUG 2700 × 1800", 0, 0);
  c.restore();
}
/** Cement sacks slumped against the wall: [left, right, top, bottom, tilt]. */
const BAGS = [
  [330, 458, 747, 784, 0],
  [338, 462, 716, 752, -0.012],
  [334, 448, 688, 722, 0.03],
] as const;
function bags(c: Ctx) {
  BAGS.forEach(([x0, x1, y0, y1, tilt], i) => {
    const w = x1 - x0;
    const h = y1 - y0;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    c.save();
    c.translate(cx, cy);
    c.rotate(tilt);
    c.translate(-cx, -cy);
    smooth(c, [[x0 + 4, y1], [x0 - 2, cy + 4], [x0 + 6, y0 + 3], [cx, y0 - 3], [x1 - 6, y0 + 3], [x1 + 2, cy + 4], [x1 - 4, y1], [cx, y1 + 2]]);
    c.fillStyle = vGrad(c, y0, y1, [[0, "#ddd0b2"], [0.42, "#cdbd99"], [0.5, "#b6a582"], [1, "#9a8a6a"]]);
    c.fill();
    c.save();
    c.clip();
    // the folded ends, the seam between the top and the face
    c.fillStyle = "rgba(70,58,38,0.28)";
    c.beginPath();
    c.moveTo(x0 - 4, y0);
    c.lineTo(x0 + 16, cy);
    c.lineTo(x0 - 4, y1);
    c.fill();
    c.beginPath();
    c.moveTo(x1 + 4, y0);
    c.lineTo(x1 - 16, cy);
    c.lineTo(x1 + 4, y1);
    c.fill();
    line(c, [x0 + 10, y0 + h * 0.44], [x1 - 10, y0 + h * 0.44], "rgba(90,74,48,0.35)", 1.2);
    // the print: a green panel, a cream band of type
    const px = cx - w * 0.22;
    const py = y0 + h * 0.52;
    const pw = w * 0.44;
    const ph = h * 0.38;
    c.fillStyle = "rgba(62,98,66,0.85)";
    c.fillRect(px, py, pw, ph);
    c.fillStyle = "rgba(236,226,200,0.8)";
    c.fillRect(px + 5, py + ph * 0.36, pw - 10, ph * 0.28);
    c.fillStyle = "rgba(176,70,48,0.8)";
    c.fillRect(px - 12, py, 6, ph);
    c.restore();
    c.restore();
    // spilt cement beside the bottom one
    if (i === 0) ell(c, x1 + 14, y1 - 1, 14, 3, "rgba(200,196,186,0.45)");
  });
}
/** A dust sheet thrown over an armchair, where the sofa will go: its outline, and its folds. */
const SHEET: Poly = [
  [546, 808], [550, 778], [556, 740], [562, 708], [574, 696], [598, 693], [614, 698], [622, 686], [628, 656], [642, 636],
  [670, 626], [702, 627], [726, 638], [736, 660], [740, 686], [746, 698], [764, 693], [782, 700], [788, 724], [790, 768],
  [796, 809], [770, 813], [742, 806], [712, 814], [680, 807], [650, 815], [620, 807], [590, 814], [566, 807],
];
const FOLDS: ReadonlyArray<readonly [XY, XY, XY]> = [
  [[586, 700], [580, 750], [588, 810]], [[566, 716], [560, 762], [566, 810]], [[652, 722], [646, 768], [652, 814]],
  [[692, 724], [698, 766], [692, 812]], [[722, 722], [716, 770], [726, 812]], [[768, 700], [772, 752], [770, 812]],
  [[664, 632], [660, 668], [668, 704]], [[706, 630], [712, 664], [704, 700]],
];
function dustSheet(c: Ctx) {
  smooth(c, SHEET);
  c.fillStyle = hGrad(c, 546, 796, [[0, "#ebe7de"], [0.5, "#dad5ca"], [1, "#aaa498"]]);
  c.fill();
  c.save();
  c.clip();
  // lit from above: the tops bright, the drop to the floor in its own shade
  c.fillStyle = vGrad(c, 625, 812, [[0, "rgba(255,255,255,0.16)"], [0.45, "rgba(0,0,0,0)"], [1, "rgba(30,26,20,0.24)"]]);
  c.fillRect(540, 620, 260, 200);
  // the arms stand forward of the seat: their inner faces fall into shade
  c.fillStyle = "rgba(60,54,44,0.16)";
  c.fillRect(612, 700, 10, 112);
  c.fillRect(734, 700, 12, 112);
  // the seat's front edge catches the light; the cloth falls away beneath it
  c.fillStyle = vGrad(c, 712, 740, [[0, "rgba(255,255,255,0.28)"], [0.25, "rgba(255,255,255,0)"], [0.4, "rgba(50,44,36,0.16)"], [1, "rgba(50,44,36,0)"]]);
  c.fillRect(616, 712, 124, 28);
  // folds: a shadowed crease with a lit ridge beside it
  for (const [a, b, e] of FOLDS)
    for (const [dx, st, w] of [[0, "rgba(78,70,58,0.36)", 2.4], [3.2, "rgba(255,255,255,0.32)", 1.6]] as const) {
      c.beginPath();
      c.moveTo(a[0] + dx, a[1]);
      c.quadraticCurveTo(b[0] + dx, b[1], e[0] + dx, e[1]);
      c.strokeStyle = st;
      c.lineWidth = w;
      c.lineCap = "round";
      c.stroke();
    }
  // old paint on it
  const r = mulberry32(9);
  for (let k = 0; k < 30; k++) ell(c, 556 + r() * 230, 640 + r() * 168, 1.5 + r() * 3, 1.2 + r() * 2, rgba(r() < 0.55 ? "#b5653f" : "#6f7d55", 0.55));
  c.restore();
  // the hem lies on the floor
  c.strokeStyle = "rgba(70,62,50,0.4)";
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(548, 808);
  c.quadraticCurveTo(620, 818, 680, 809);
  c.quadraticCurveTo(742, 816, 794, 809);
  c.stroke();
}
/** An upright cylinder standing on the floor at (X, Z), its body painted by `body`; where its top and foot lie. */
function cylinder(c: Ctx, X: number, Z: number, rad: number, h: number, body: (cx: number, rx: number) => Paint, top: string) {
  const s = S(Z);
  const cx = P(X, 0, Z)[0];
  const yb = P(X, 1.2, Z)[1];
  const yt = P(X, 1.2 - h, Z)[1];
  const rx = rad * s;
  const ryb = (P(X, 1.2, Z - rad)[1] - P(X, 1.2, Z + rad)[1]) / 2;
  const ryt = (P(X, 1.2 - h, Z - rad)[1] - P(X, 1.2 - h, Z + rad)[1]) / 2;
  c.beginPath();
  c.moveTo(cx - rx, yt);
  c.lineTo(cx - rx, yb);
  c.ellipse(cx, yb, rx, ryb, 0, Math.PI, 0, true);
  c.lineTo(cx + rx, yt);
  c.closePath();
  c.fillStyle = body(cx, rx);
  c.fill();
  ell(c, cx, yt, rx, ryt, top);
  return { cx, rx, yt, yb, ryt };
}
function tins(c: Ctx) {
  const metal = (cx: number, rx: number) => hGrad(c, cx - rx, cx + rx, [[0, "#6f747a"], [0.35, "#d5d9dd"], [0.6, "#a3a8ae"], [1, "#5f646a"]]);
  // a roller tray, terracotta in it
  const tr = W3([[0.62, 1.18, 3.02], [1.02, 1.18, 3.02], [1.02, 1.17, 2.72], [0.62, 1.17, 2.72]]);
  oval(c, (tr[0][0] + tr[2][0]) / 2, tr[2][1] + 4, 70, 12, "#1d1a16", 0.45);
  fillP(c, tr, "#9aa0a5");
  fillP(c, W3([[0.66, 1.17, 2.98], [0.98, 1.17, 2.98], [0.98, 1.165, 2.8], [0.66, 1.165, 2.8]]), "#b4603c");
  const ra = P(0.62, 1.12, 2.86);
  const rb = P(1.02, 1.12, 2.86);
  c.lineCap = "round";
  line(c, ra, rb, "#d7cdbd", 11);
  line(c, [ra[0], ra[1] - 3], [rb[0], rb[1] - 3], "rgba(255,255,255,0.4)", 2);
  line(c, rb, [rb[0] + 26, rb[1] - 30], "#2b2b2d", 3);
  // two tins, one open
  const b = cylinder(c, 1.47, 3.18, 0.11, 0.17, metal, "#a9aeb3");
  ell(c, b.cx, b.yt, b.rx * 0.84, b.ryt * 0.8, "#8d9297");
  const a = cylinder(c, 1.2, 2.94, 0.125, 0.19, metal, "#c0c4c8");
  ell(c, a.cx, a.yt, a.rx * 0.86, a.ryt * 0.82, "#b4603c");
  ell(c, a.cx - a.rx * 0.2, a.yt - a.ryt * 0.2, a.rx * 0.3, a.ryt * 0.25, "rgba(255,220,190,0.35)");
  // labels and a drip
  for (const t of [a, b]) {
    const y0 = lerp(t.yt, t.yb, 0.3);
    const y1 = lerp(t.yt, t.yb, 0.72);
    c.fillStyle = "rgba(244,240,232,0.88)";
    c.fillRect(t.cx - t.rx + 1, y0, t.rx * 2 - 2, y1 - y0);
    c.fillStyle = "#b4603c";
    c.fillRect(t.cx - t.rx + 1, y0 + (y1 - y0) * 0.55, t.rx * 2 - 2, (y1 - y0) * 0.2);
  }
  c.fillStyle = "#b4603c";
  c.beginPath();
  c.moveTo(a.cx + a.rx * 0.3, a.yt + 2);
  c.quadraticCurveTo(a.cx + a.rx * 0.36, a.yt + 30, a.cx + a.rx * 0.42, a.yt + 2);
  c.fill();
  ell(c, a.cx + a.rx * 0.36, a.yt + 26, 3.5, 4.5, "#b4603c");
}
function bulbFitting(c: Ctx) {
  line(c, [540, 238], [540, 336], "#29241f", 2.2);
  fillP(c, [[533, 328], [547, 328], [547, 344], [533, 344]], "#3a2f26");
  line(c, [535, 330], [535, 342], "rgba(255,240,220,0.3)", 1.2);
  ell(c, 540, 357, 11.5, 14, "rgba(228,226,216,0.75)");
}
/** The stepladder, a sprite of its own (the bulb lights it as one thing). */
function ladderSprite() {
  return layer(
    "reveal-ladder",
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      c.lineCap = "round";
      oval(c, 200, 884, 110, 22, "#14110d", 0.5);
      const top = (X: number, Z: number): XYZ => [X, -0.3, Z];
      const rail = (a: XYZ, b: XYZ, w: number, col: string) => {
        const A = P(a[0], a[1], a[2]);
        const B = P(b[0], b[1], b[2]);
        line(c, A, B, col, w);
        line(c, [A[0] - w * 0.25, A[1]], [B[0] - w * 0.25, B[1]], "rgba(255,255,255,0.45)", 1.4);
      };
      // the back legs, then the treads on the front legs
      rail([-1.66, 1.2, 3.64], top(-1.6, 3.36), 8, "#9ea4aa");
      rail([-1.24, 1.2, 3.64], top(-1.3, 3.36), 8, "#9ea4aa");
      line(c, P(-1.64, 0.45, 3.5), P(-1.26, 0.45, 3.5), "#8f959b", 4);
      for (let h = 0.3; h < 1.4; h += 0.34) {
        const f = h / 1.5;
        const xl = -1.7 + 0.1 * f;
        const xr = -1.2 - 0.1 * f;
        const y = 1.2 - h;
        const z = 3.02 + 0.3 * f;
        const q = W3([[xl, y, z + 0.06], [xr, y, z + 0.06], [xr, y, z - 0.03], [xl, y, z - 0.03]]);
        fillP(c, q, "#c9cdd2");
        line(c, q[3], q[2], "#8a9096", 2.5);
      }
      rail([-1.7, 1.2, 3.02], top(-1.6, 3.32), 10, "#c3c8cd");
      rail([-1.2, 1.2, 3.02], top(-1.3, 3.32), 10, "#c3c8cd");
      // the top cap
      softP(c, W3([[-1.64, -0.33, 3.4], [-1.26, -0.33, 3.4], [-1.26, -0.33, 3.26], [-1.64, -0.33, 3.26]]), "#4e535a", 3);
      softP(c, W3([[-1.64, -0.33, 3.26], [-1.26, -0.33, 3.26], [-1.26, -0.26, 3.26], [-1.64, -0.26, 3.26]]), "#3c4047", 3);
      // feet
      for (const X of [-1.7, -1.2]) {
        const p = P(X, 1.2, 3.02);
        ell(c, p[0], p[1] - 2, 7, 3.5, "#26282b");
      }
      // paint on it
      const r = mulberry32(17);
      for (let i = 0; i < 18; i++) {
        const p = P(-1.7 + r() * 0.5, 1.1 - r() * 1.3, 3.05 + r() * 0.25);
        ell(c, p[0], p[1], 1.4 + r() * 2.4, 1.2 + r() * 2, rgba(r() < 0.6 ? "#b4603c" : "#efe9de", 0.8));
      }
    },
    RES,
  );
}
/** BEFORE as it stands, unlit. */
function beforeBase() {
  return layer(
    `reveal-before-base-${fontsReady()}`,
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      shellBefore(c);
      tape(c);
      windowBefore(c);
      wallWorks(c);
      oval(c, 398, 790, 110, 12, "#141210", 0.55);
      bags(c);
      oval(c, 672, 812, 150, 16, "#141210", 0.6);
      dustSheet(c);
      bulbFitting(c);
      tins(c);
      stamp(c, ladderSprite());
    },
    RES,
  );
}
/** BEFORE under its one bare bulb: bright round it, falling off hard. */
function beforeLayer() {
  return layer(
    `reveal-before-${fontsReady()}`,
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      stamp(c, beforeBase());
      lightMap(c, (l) => {
        l.fillStyle = "#23252a";
        l.fillRect(X0, Y0, CW, CH);
        l.globalCompositeOperation = "lighter";
        radial(l, 540, 372, 600, "#b3b4b0");
        radial(l, 540, 300, 300, "#7f807c");
        oval(l, 540, 850, 470, 190, "#77766f");
        radial(l, 540, 600, 1000, "#35373b");
        // the night through the window, a cool spill on the screed below it
        oval(l, 196, 826, 220, 96, "#1c2436");
        l.globalCompositeOperation = "source-over";
        glassLight(l, "#ffffff");
        silhouette(l, ladderSprite(), hGrad(l, 140, 262, [[0, "#a19f9a"], [1, "#dcd9d2"]]));
      });
    },
    RES,
  );
}

// ——— AFTER: the room ———

/** The print's picture: an arch, a sun and a field, mounted in a walnut frame. */
function artwork(): HTMLCanvasElement {
  const w = 300;
  const h = 400;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const a = cv.getContext("2d");
  if (!a) return cv;
  a.fillStyle = "#8f663d";
  a.fillRect(0, 0, w, h);
  a.fillStyle = "#b8895a";
  a.fillRect(6, 6, w - 12, h - 12);
  a.fillStyle = "#7d5631";
  a.fillRect(16, 16, w - 32, h - 32);
  a.fillStyle = "#efe7d8";
  a.fillRect(20, 20, w - 40, h - 40);
  const px = 58;
  const py = 66;
  const pw = w - 116;
  const ph = h - 132;
  a.fillStyle = "#e7dac3";
  a.fillRect(px, py, pw, ph);
  a.fillStyle = "#d49b3f";
  a.beginPath();
  a.arc(px + pw * 0.68, py + ph * 0.28, pw * 0.2, 0, TAU);
  a.fill();
  const ax = px + pw * 0.16;
  const aw = pw * 0.52;
  const at = py + ph * 0.4;
  a.fillStyle = "#b25e3a";
  a.beginPath();
  a.moveTo(ax, py + ph);
  a.lineTo(ax, at + aw / 2);
  a.arc(ax + aw / 2, at + aw / 2, aw / 2, Math.PI, 0);
  a.lineTo(ax + aw, py + ph);
  a.fill();
  a.fillStyle = "#5d6a43";
  a.fillRect(px + pw * 0.58, py + ph * 0.66, pw * 0.3, ph * 0.34);
  a.strokeStyle = "#2c2925";
  a.lineWidth = 2.2;
  a.beginPath();
  a.moveTo(px + pw * 0.08, py + ph * 0.62);
  a.lineTo(px + pw * 0.94, py + ph * 0.62);
  a.stroke();
  return cv;
}
/** The framed print on the right wall, drawn in slices so it keeps the wall's perspective. */
function hangPrint(c: Ctx) {
  const src = artwork();
  const n = 40;
  const z0 = 4.45;
  const z1 = 3.65;
  const y0 = -0.66;
  const y1 = 0.16;
  fillP(c, W3([[1.99, y0 + 0.04, z0 + 0.02], [1.99, y0 + 0.04, z1 + 0.04], [1.99, y1 + 0.05, z1 + 0.04], [1.99, y1 + 0.05, z0 + 0.02]]), "rgba(40,26,12,0.25)");
  for (let i = 0; i < n; i++) {
    const za = lerp(z0, z1, i / n);
    const zb = lerp(z0, z1, (i + 1) / n);
    const zm = (za + zb) / 2;
    const xa = P(1.98, 0, za)[0];
    const xb = P(1.98, 0, zb)[0];
    const ya = P(1.98, y0, zm)[1];
    const yb = P(1.98, y1, zm)[1];
    c.drawImage(src, (src.width * i) / n, 0, src.width / n, src.height, xa, ya, xb - xa + 0.7, yb - ya);
  }
}
function rug(c: Ctx) {
  const zf = 2.75;
  const zb = 4.55;
  const xs = 1.35;
  const Yr = 1.198;
  const q = W3([[-xs, Yr, zb], [xs, Yr, zb], [xs, Yr, zf], [-xs, Yr, zf]]);
  fillP(c, W3([[-xs - 0.04, 1.2, zb + 0.04], [xs + 0.04, 1.2, zb + 0.04], [xs + 0.05, 1.2, zf - 0.04], [-xs - 0.05, 1.2, zf - 0.04]]), "rgba(40,24,10,0.2)");
  fillP(c, q, "#dbcfb8");
  c.save();
  path(c, q);
  c.clip();
  for (let z = zf; z < zb; z += 0.05) fillP(c, W3([[-xs, Yr, z], [xs, Yr, z], [xs, Yr, z + 0.025], [-xs, Yr, z + 0.025]]), "rgba(120,95,60,0.07)");
  speckle(c, q, 600, ["#b8aa90", "#f0e8d8"], 51, 0.8, 1.8, 0.15, 0.35);
  c.restore();
  // a terracotta border, twice
  for (const [ins, st, w] of [[0.13, "rgba(176,96,62,0.85)", 2.6], [0.19, "rgba(176,96,62,0.55)", 1.4]] as const) {
    path(c, W3([[-xs + ins, Yr, zb - ins], [xs - ins, Yr, zb - ins], [xs - ins, Yr, zf + ins], [-xs + ins, Yr, zf + ins]]));
    c.strokeStyle = st;
    c.lineWidth = w;
    c.stroke();
  }
  // its front edge and fringe
  const fl = P(-xs, Yr, zf);
  const fr = P(xs, Yr, zf);
  fillP(c, [fl, fr, [fr[0], fr[1] + 4], [fl[0], fl[1] + 4]], "#bdb099");
  for (let i = 0; i <= 64; i++) {
    const x = lerp(fl[0], fr[0], i / 64);
    line(c, [x, fl[1] + 4], [x + 1.2, fl[1] + 13], "rgba(226,216,196,0.85)", 1.4);
  }
}
const OL = "#5f6d45";
const OLD = "#47522f";
const OLL = "#7b8a5c";
/** The olive sofa: back, cushions, arms, walnut legs, two cushions of its own. */
function sofa(c: Ctx) {
  oval(c, 540, 800, 280, 26, "#1b140c", 0.5);
  fillP(c, [[330, 760], [750, 760], [760, 806], [320, 806]], "rgba(30,20,10,0.12)");
  // the back
  softP(c, W3([[-1.15, 0.36, 4.95], [1.15, 0.36, 4.95], [1.15, 0.36, 4.7], [-1.15, 0.36, 4.7]]), OLL, 5);
  const back = W3([[-1.15, 0.36, 4.7], [1.15, 0.36, 4.7], [1.15, 1.14, 4.7], [-1.15, 1.14, 4.7]]);
  softP(c, back, vGrad(c, back[0][1], back[2][1], [[0, OL], [1, OLD]]), 5);
  // back cushions, leaning
  for (const [x0, x1] of [[-0.94, -0.01], [0.01, 0.94]]) {
    const f = W3([[x0, 0.4, 4.63], [x1, 0.4, 4.63], [x1, 0.77, 4.47], [x0, 0.77, 4.47]]);
    softP(c, W3([[x0, 0.4, 4.7], [x1, 0.4, 4.7], [x1, 0.4, 4.63], [x0, 0.4, 4.63]]), OLL, 6);
    softP(c, f, vGrad(c, f[0][1], f[2][1], [[0, OLL], [0.35, OL], [1, OLD]]), 7);
    line(c, [f[0][0] + 6, f[0][1] + 1], [f[1][0] - 6, f[1][1] + 1], "rgba(222,236,196,0.28)", 2);
  }
  // arms: inner faces under the cushions
  for (const x of [-0.93, 0.93]) softP(c, W3([[x, 0.56, 4.95], [x, 0.56, 4.05], [x, 0.88, 4.05], [x, 0.88, 4.95]]), OLD, 4);
  // seat cushions
  for (const [x0, x1] of [[-0.94, -0.01], [0.01, 0.94]]) {
    const top = W3([[x0, 0.74, 4.48], [x1, 0.74, 4.48], [x1, 0.74, 4.08], [x0, 0.74, 4.08]]);
    softP(c, top, vGrad(c, top[0][1], top[2][1], [[0, OL], [0.7, OLL], [1, "#8a9a69"]]), 7);
    const fr = W3([[x0, 0.74, 4.08], [x1, 0.74, 4.08], [x1, 0.88, 4.08], [x0, 0.88, 4.08]]);
    softP(c, fr, vGrad(c, fr[0][1], fr[2][1], [[0, OLL], [1, OLD]]), 6);
  }
  // arms: tops and fronts
  for (const [x0, x1] of [[-1.15, -0.93], [0.93, 1.15]]) {
    softP(c, W3([[x0, 0.56, 4.95], [x1, 0.56, 4.95], [x1, 0.56, 4.05], [x0, 0.56, 4.05]]), OLL, 6);
    const fr = W3([[x0, 0.56, 4.05], [x1, 0.56, 4.05], [x1, 1.13, 4.05], [x0, 1.13, 4.05]]);
    softP(c, fr, vGrad(c, fr[0][1], fr[2][1], [[0, OL], [1, OLD]]), 6);
    line(c, [fr[0][0] + 4, fr[0][1] + 1], [fr[1][0] - 4, fr[1][1] + 1], "rgba(222,236,196,0.3)", 2);
  }
  const base = W3([[-0.93, 0.88, 4.06], [0.93, 0.88, 4.06], [0.93, 1.13, 4.06], [-0.93, 1.13, 4.06]]);
  softP(c, base, vGrad(c, base[0][1], base[2][1], [[0, OL], [1, "#3b4527"]]), 4);
  // legs in walnut
  for (const X of [-1.1, 1.1]) line(c, P(X, 1.13, 4.07), P(X, 1.2, 4.07), "#3a2617", 7);
  // cushions: boucle and ochre velvet
  pillow(c, P(-0.7, 0.55, 4.5), 62, -0.16, "#ece4d4", "#cfc4b0", true);
  pillow(c, P(0.72, 0.55, 4.5), 60, 0.14, "#cc9440", "#9d6c26", false);
}
function pillow(c: Ctx, p: XY, s: number, rot: number, a: string, b: string, boucle: boolean) {
  c.save();
  c.translate(p[0], p[1]);
  c.rotate(rot);
  c.beginPath();
  c.moveTo(-s, -s * 0.9);
  c.quadraticCurveTo(0, -s * 0.7, s, -s * 0.9);
  c.quadraticCurveTo(s * 0.82, 0, s, s * 0.9);
  c.quadraticCurveTo(0, s * 0.72, -s, s * 0.9);
  c.quadraticCurveTo(-s * 0.82, 0, -s, -s * 0.9);
  c.closePath();
  c.fillStyle = vGrad(c, -s, s, [[0, a], [1, b]]);
  c.fill();
  c.save();
  c.clip();
  if (boucle) {
    const r = mulberry32(61);
    for (let i = 0; i < 140; i++) {
      c.beginPath();
      c.arc(-s + r() * 2 * s, -s + r() * 2 * s, 1.6 + r() * 1.6, 0, TAU);
      c.strokeStyle = "rgba(150,135,110,0.35)";
      c.lineWidth = 1;
      c.stroke();
    }
  }
  radial(c, -s * 0.3, -s * 0.4, s * 1.1, "#ffffff", 0.18);
  c.restore();
  c.restore();
}
/** A travertine drum, books and a vase on it. */
function table(c: Ctx) {
  const cx = 540;
  const ty = 769;
  const rx = 88;
  const ry = 22;
  const by = 846;
  const bry = 31;
  oval(c, cx + 6, by + 6, 120, 30, "#1b140c", 0.55);
  c.beginPath();
  c.moveTo(cx - rx, ty);
  c.lineTo(cx - rx, by);
  c.ellipse(cx, by, rx, bry, 0, Math.PI, 0, true);
  c.lineTo(cx + rx, ty);
  c.closePath();
  c.fillStyle = hGrad(c, cx - rx, cx + rx, [[0, "#b9a585"], [0.35, "#e1d1b4"], [0.7, "#d3c1a2"], [1, "#a8936f"]]);
  c.fill();
  c.save();
  c.clip();
  for (let y = ty + 8; y < by + 30; y += 9) {
    c.strokeStyle = `rgba(150,125,90,${0.18 + ((y * 7) % 5) * 0.03})`;
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(cx, y, rx, ry + (y - ty) * 0.12, 0, 0.1, Math.PI - 0.1);
    c.stroke();
  }
  const r = mulberry32(71);
  for (let i = 0; i < 40; i++) ell(c, cx - rx + r() * 2 * rx, ty + r() * (by - ty + 20), 1 + r() * 1.6, 0.8 + r(), "rgba(120,98,70,0.45)");
  c.restore();
  ell(c, cx, ty, rx, ry, "#e8dcc3");
  c.save();
  c.beginPath();
  c.ellipse(cx, ty, rx, ry, 0, 0, TAU);
  c.clip();
  radial(c, cx - 30, ty - 6, 80, "#fffaf0", 0.35);
  c.restore();
  // books
  softP(c, [[500, 760], [562, 756], [574, 766], [512, 770]], "#efe6d6", 2);
  softP(c, [[512, 770], [574, 766], [574, 772], [512, 776]], "#cfc3ad", 1);
  softP(c, [[504, 752], [558, 749], [568, 757], [514, 761]], "#b25e3a", 2);
  // a black vase with a dried branch
  ell(c, 588, 758, 13, 15, "#24221f");
  ell(c, 584, 752, 4, 6, "rgba(255,255,255,0.18)");
  c.strokeStyle = "#6e5a3e";
  c.lineWidth = 1.6;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(588, 745);
  c.quadraticCurveTo(596, 700, 618, 676);
  c.moveTo(600, 712);
  c.lineTo(616, 704);
  c.moveTo(594, 726);
  c.lineTo(580, 712);
  c.stroke();
}
/** A leather pouf. */
function pouf(c: Ctx) {
  oval(c, 840, 890, 90, 22, "#1b140c", 0.55);
  const cx = 835;
  const yt = 798;
  const yb = 887;
  const rx = 59;
  const ryt = 17;
  const ryb = 24;
  c.beginPath();
  c.moveTo(cx - rx, yt);
  c.quadraticCurveTo(cx - rx - 4, (yt + yb) / 2, cx - rx + 2, yb - 4);
  c.ellipse(cx, yb - 4, rx - 2, ryb, 0, Math.PI, 0, true);
  c.quadraticCurveTo(cx + rx + 4, (yt + yb) / 2, cx + rx, yt);
  c.closePath();
  c.fillStyle = hGrad(c, cx - rx, cx + rx, [[0, "#6f3c1f"], [0.3, "#a7643a"], [0.55, "#b9764a"], [1, "#6a381c"]]);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = "rgba(60,30,12,0.45)";
  c.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    const x = cx + i * 17;
    c.beginPath();
    c.moveTo(x, yt + 6);
    c.quadraticCurveTo(x + i * 3, (yt + yb) / 2, x + i * 1.5, yb + 10);
    c.stroke();
  }
  c.restore();
  ell(c, cx, yt, rx, ryt, "#b06c40");
  c.save();
  c.beginPath();
  c.ellipse(cx, yt, rx, ryt, 0, 0, TAU);
  c.clip();
  radial(c, cx - 18, yt - 4, 60, "#ffe1c0", 0.32);
  c.restore();
  c.strokeStyle = "rgba(70,34,14,0.55)";
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(cx, yt, rx - 1, ryt - 1, 0, 0, TAU);
  c.stroke();
  ell(c, cx, yt, 4, 2, "#5a2d14");
}
function floorLamp(c: Ctx) {
  const [x, y] = [803, 781];
  oval(c, x + 4, y + 2, 44, 8, "#1b140c", 0.55);
  ell(c, x, y - 2, 23, 5, "#262422");
  line(c, [x, y - 4], [x, 566], "#2a2725", 3.2);
  line(c, [x - 1.2, y - 4], [x - 1.2, 566], "rgba(255,255,255,0.25)", 1);
  lampShade(c, "#efe5d2", "#d9ccb4");
}
/** The floor lamp's pleated shade, lit (`a` its brightest, `b` its edges) or not. */
function lampShade(c: Ctx, a: string, b: string) {
  const x = LAMP[0];
  const top = 517;
  const bot = 568;
  const rt = 30;
  const rb = 36;
  c.beginPath();
  c.moveTo(x - rt, top);
  c.lineTo(x + rt, top);
  c.lineTo(x + rb, bot);
  c.lineTo(x - rb, bot);
  c.closePath();
  c.fillStyle = hGrad(c, x - rb, x + rb, [[0, b], [0.4, a], [1, b]]);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = "rgba(150,130,100,0.18)";
  c.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    c.beginPath();
    c.moveTo(x + i * 3.6, top);
    c.lineTo(x + i * 4.4, bot);
    c.stroke();
  }
  c.restore();
  ell(c, x, bot, rb, 2.6, "rgba(120,100,70,0.6)");
}
/** A paper globe on a cord, lit or not. */
function globe(c: Ctx, on: boolean) {
  const [x, y, r] = GLOBE;
  ell(c, 540, 240, 16, 3.5, "#efe9df");
  line(c, [540, 242], [540, y - r + 4], "#2c2824", 1.8);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.3, r * 0.1, x, y, r);
  if (on) {
    g.addColorStop(0, "#fffbef");
    g.addColorStop(0.6, "#ffe4b4");
    g.addColorStop(1, "#f2b874");
  } else {
    g.addColorStop(0, "#f8f3ea");
    g.addColorStop(0.7, "#e7ddcd");
    g.addColorStop(1, "#c9bba4");
  }
  c.fillStyle = g;
  c.fill();
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  c.strokeStyle = on ? "rgba(200,130,60,0.35)" : "rgba(140,120,90,0.3)";
  c.lineWidth = 1.2;
  for (let k = -5; k <= 5; k++) {
    const yy = y + k * r * 0.17;
    const w = Math.sqrt(Math.max(0, r * r - (yy - y) * (yy - y)));
    c.beginPath();
    c.ellipse(x, yy, w, w * 0.34, 0, Math.PI, TAU);
    c.stroke();
  }
  c.restore();
  line(c, [x - 6, y + r - 2], [x + 6, y + r - 2], on ? "rgba(160,90,30,0.5)" : "rgba(90,80,60,0.5)", 3);
}
/** The fiddle-leaf fig's leaves, from the top of its pot: [dx, dy, direction (degrees), length, width, in front?]. */
const LEAVES: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [-6, -262, -100, 78, 46, 0], [-8, -250, -150, 74, 44, 0], [-4, -244, -40, 76, 44, 0],
  [-44, -228, -160, 70, 42, 0], [46, -196, -30, 72, 42, 0], [-40, -222, -105, 66, 40, 1],
  [44, -192, -80, 66, 40, 1], [0, -205, -125, 70, 42, 1], [2, -200, -60, 72, 42, 1],
  [-2, -160, -170, 68, 40, 1], [4, -150, -10, 70, 42, 1], [-2, -118, -150, 60, 36, 1],
  [2, -110, -25, 62, 38, 1], [-1, -238, -88, 64, 38, 1],
];
/** The fig in its stone pot, a sprite of its own (each light paints it as one thing). */
function plantSprite() {
  return layer(
    "reveal-plant",
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      const bot = P(-1.42, 1.2, 3.25);
      const top = P(-1.42, 0.8, 3.25);
      const s = S(3.25);
      const rx = 0.21 * s;
      const rb = 0.165 * s;
      oval(c, bot[0] - 12, bot[1] + 2, 92, 18, "#16100a", 0.55);
      // the pot: stone, tapered
      c.beginPath();
      c.moveTo(top[0] - rx, top[1]);
      c.lineTo(bot[0] - rb, bot[1] - 6);
      c.ellipse(bot[0], bot[1] - 6, rb, 9, 0, Math.PI, 0, true);
      c.lineTo(top[0] + rx, top[1]);
      c.closePath();
      c.fillStyle = hGrad(c, top[0] - rx, top[0] + rx, [[0, "#8b8072"], [0.4, "#c3b8a6"], [0.75, "#a99d8a"], [1, "#7c7162"]]);
      c.fill();
      ell(c, top[0], top[1], rx, 10, "#cfc5b3");
      ell(c, top[0], top[1] + 1, rx - 6, 7, "#3b2c1f");
      // the trunk
      const [x, y] = top;
      c.strokeStyle = "#5a4630";
      c.lineCap = "round";
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x + 2, y);
      c.bezierCurveTo(x - 4, y - 90, x + 10, y - 170, x - 6, y - 262);
      c.stroke();
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + 1, y - 120);
      c.quadraticCurveTo(x + 30, y - 160, x + 46, y - 196);
      c.stroke();
      c.beginPath();
      c.moveTo(x - 2, y - 170);
      c.quadraticCurveTo(x - 30, y - 200, x - 44, y - 228);
      c.stroke();
      LEAVES.forEach(([dx, dy, dir, len, wd, front], i) =>
        leaf(c, x + dx, y + dy, (dir * Math.PI) / 180, len, wd, front ? "#3f6232" : "#2a4324", front ? "#5f8546" : "#3b5a2f", i),
      );
    },
    RES,
  );
}
function leaf(c: Ctx, x: number, y: number, dir: number, L: number, Wd: number, a: string, b: string, i: number) {
  c.save();
  c.translate(x, y);
  c.rotate(dir - Math.PI / 2);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(Wd * 0.5, L * 0.08, Wd * 0.34, L * 0.42, Wd * 0.58, L * 0.68);
  c.bezierCurveTo(Wd * 0.74, L * 0.96, Wd * 0.18, L * 1.06, 0, L);
  c.bezierCurveTo(-Wd * 0.18, L * 1.06, -Wd * 0.74, L * 0.96, -Wd * 0.58, L * 0.68);
  c.bezierCurveTo(-Wd * 0.34, L * 0.42, -Wd * 0.5, L * 0.08, 0, 0);
  const g = c.createLinearGradient(-Wd / 2, 0, Wd / 2, L);
  g.addColorStop(0, b);
  g.addColorStop(1, a);
  c.fillStyle = g;
  c.fill();
  // the midrib, then the veins
  c.strokeStyle = "rgba(200,225,160,0.4)";
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(0, 2);
  c.quadraticCurveTo(i % 2 ? 3 : -3, L * 0.5, 0, L * 0.94);
  c.stroke();
  c.lineWidth = 0.8;
  c.strokeStyle = "rgba(200,225,160,0.22)";
  for (let k = 0.25; k < 0.9; k += 0.17) {
    c.beginPath();
    c.moveTo(0, L * k);
    c.lineTo(Wd * 0.4, L * (k + 0.1));
    c.moveTo(0, L * k);
    c.lineTo(-Wd * 0.4, L * (k + 0.1));
    c.stroke();
  }
  c.restore();
}
/** AFTER as finished, unlit. */
function afterBase() {
  return layer(
    "reveal-after-base",
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      shellAfter(c);
      windowAfter(c);
      curtains(c);
      hangPrint(c);
      rug(c);
      floorLamp(c);
      sofa(c);
      table(c);
      pouf(c);
      globe(c, false);
      stamp(c, plantSprite());
    },
    RES,
  );
}
/** AFTER in the evening: only the window's blue light. */
function afterDusk() {
  return layer(
    "reveal-after-dusk",
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      stamp(c, afterBase());
      lightMap(c, (l) => {
        l.fillStyle = "#7a8295";
        l.fillRect(X0, Y0, CW, CH);
        l.globalCompositeOperation = "lighter";
        oval(l, 220, 800, 340, 170, "#384156");
        radial(l, 930, 540, 320, "#323a4e");
        radial(l, 540, 520, 640, "#262c3b");
        l.globalCompositeOperation = "source-over";
        glassLight(l, "#ffffff");
        silhouette(l, plantSprite(), hGrad(l, 130, 310, [[0, "#4d5464"], [1, "#68707f"]]));
      });
    },
    RES,
  );
}
/** AFTER with its lamps on: the globe, the cove and the floor lamp. */
function afterLit() {
  return layer(
    "reveal-after-lit",
    CW,
    CH,
    (c) => {
      c.translate(-X0, -Y0);
      stamp(c, afterBase());
      lightMap(c, (l) => {
        l.fillStyle = "#382e26";
        l.fillRect(X0, Y0, CW, CH);
        l.globalCompositeOperation = "lighter";
        // the paper globe fills the room, and pools on the floor below it
        reach(l, 540, 337, 760, "#c8ac8c");
        reachOval(l, 540, 900, 560, 260, "#5c4f42");
        // the cove washes the back wall down from the top
        l.save();
        path(l, BACK);
        l.clip();
        l.fillStyle = vGrad(l, 358, 600, [[0, "#a08a70"], [0.45, "rgba(120,103,84,0.35)"], [1, "rgba(0,0,0,0)"]]);
        l.fillRect(250, 358, 580, 250);
        l.restore();
        // the floor lamp: up the wall from the open shade, down on the floor
        reachOval(l, 803, 470, 140, 220, "#8a7660");
        reach(l, 803, 545, 250, "#7a6652");
        reachOval(l, 803, 800, 210, 76, "#8a7660");
        l.globalCompositeOperation = "source-over";
        glassLight(l, "#8794b0");
        silhouette(l, plantSprite(), hGrad(l, 130, 310, [[0, "#6f6052"], [1, "#bda78f"]]));
      });
      // lamplight on the sheers, the night deeper beyond
      c.save();
      c.globalCompositeOperation = "lighter";
      c.save();
      path(c, LWALL);
      c.clip();
      radial(c, 160, 560, 260, "#ffb066", 0.07);
      c.restore();
      // the cove: a line of light along the top of the back wall
      c.fillStyle = vGrad(c, 360, 410, [[0, "rgba(255,218,168,0.3)"], [1, "rgba(255,190,120,0)"]]);
      c.fillRect(250, 360, 580, 50);
      c.fillStyle = "rgba(255,238,206,0.85)";
      c.fillRect(252, 359, 576, 2);
      c.restore();
      // the lamps themselves
      lampShade(c, "#ffe7b8", "#f6c27c");
      ell(c, LAMP[0], 568, 36, 3, "#fff3d6");
      globe(c, true);
      c.save();
      c.globalCompositeOperation = "lighter";
      radial(c, LAMP[0], 568, 50, "#ffd9a0", 0.6);
      radial(c, GLOBE[0], GLOBE[1], 90, "#ffdca8", 0.45);
      c.restore();
    },
    RES,
  );
}

// ——— The year: chalk, then brass ———

const BX = 280;
const BY = 380;
const BW = 520;
const BH = 260;
/** "2026" chalked on the cement and underlined twice, the wall's grain wearing it away. */
function chalkLayer() {
  return layer(
    `reveal-chalk-${fontsReady()}`,
    BW,
    BH,
    (c) => {
      c.translate(-BX, -BY);
      const m = yearMetrics(c);
      const r = mulberry32(23);
      const k = pxOf(c);
      c.font = `400 196px ${FONT_HAND}`;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillStyle = "#f1efe9";
      c.shadowColor = "rgba(241,239,233,0.4)";
      c.shadowBlur = 7 * k;
      [..."2026"].forEach((d, i) => {
        const [x, w] = m.cells[i];
        c.save();
        c.translate(x + w / 2 + (r() - 0.5) * 6, YEAR.base + 8 + (r() - 0.5) * 8);
        c.rotate((r() - 0.5) * 0.09);
        c.fillText(d, 0, 0);
        c.restore();
      });
      c.shadowColor = "transparent";
      // underlined, twice
      c.strokeStyle = "#f1efe9";
      c.lineCap = "round";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(m.left - 8, YEAR.base + 34);
      c.quadraticCurveTo(YEAR.x, YEAR.base + 26, m.right + 12, YEAR.base + 30);
      c.stroke();
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(m.left + 30, YEAR.base + 47);
      c.quadraticCurveTo(YEAR.x, YEAR.base + 40, m.right - 20, YEAR.base + 45);
      c.stroke();
      // the wall's grain wears the chalk away
      c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 4200; i++) {
        c.fillStyle = `rgba(0,0,0,${0.35 + r() * 0.6})`;
        const s = 0.8 + r() * 2.2;
        c.fillRect(BX + r() * BW, BY + r() * BH, s, s * (0.6 + r()));
      }
      for (let j = 0; j < 70; j++) {
        c.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.3})`;
        c.fillRect(BX + r() * BW, BY + r() * BH, 20 + r() * 60, 1.2);
      }
    },
    1,
  );
}
/** "2027" in brushed brass letters, at dusk or lit; or "hi", the bright face alone (the glint that crosses it). */
function brassLayer(kind: "dusk" | "lit" | "hi") {
  return layer(
    `reveal-brass-${kind}-${fontsReady()}`,
    BW,
    BH,
    (c) => {
      c.translate(-BX, -BY);
      const m = yearMetrics(c);
      const k = pxOf(c);
      const font = `700 ${YEAR.size}px ${FONT_DISPLAY}`;
      const txt = "2027";
      const x = m.left;
      const y = YEAR.base;
      const isLit = kind === "lit";
      c.font = font;
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      if (kind !== "hi") {
        // the letters stand off the wall: a soft cast shadow (its text out of the way), their thickness, a lit rim
        c.save();
        // lit, the cove and the globe above throw it straight down; at dusk the window throws it right
        c.shadowColor = isLit ? "rgba(46,24,8,0.5)" : "rgba(18,20,30,0.45)";
        c.shadowBlur = (isLit ? 10 : 13) * k;
        c.shadowOffsetX = (3000 + (isLit ? 1 : 10)) * k;
        c.shadowOffsetY = (isLit ? 16 : 9) * k;
        c.fillStyle = "#000";
        c.fillText(txt, x - 3000, y);
        c.restore();
        c.fillStyle = isLit ? "#6e4c22" : "#3d3328";
        c.fillText(txt, x + 2.4, y + 3.2);
        c.fillStyle = isLit ? "rgba(255,242,208,0.95)" : "rgba(196,200,212,0.6)";
        c.fillText(txt, x - 1.2, y - 1.5);
      }
      // the face, brushed
      const t = twin(c);
      if (!t) return;
      t.font = font;
      t.textAlign = "left";
      t.textBaseline = "alphabetic";
      const stops: Stops = isLit
        ? [[0, "#f8e2a8"], [0.16, "#fff4d2"], [0.4, "#e2ba70"], [0.62, "#bb8c46"], [0.82, "#d6ab62"], [1, "#956830"]]
        : kind === "dusk"
          ? [[0, "#b8a27c"], [0.16, "#cbb791"], [0.4, "#a5885b"], [0.62, "#7d633f"], [0.82, "#94774f"], [1, "#664d2f"]]
          : [[0, "#fffaf0"], [1, "#fff0cc"]];
      t.fillStyle = vGrad(t, y - YEAR.size * 0.74, y, stops);
      t.fillText(txt, x, y);
      if (kind !== "hi") {
        t.globalCompositeOperation = "source-atop";
        const r = mulberry32(isLit ? 3 : 4);
        for (let yy = BY; yy < BY + BH; yy += 1.6) {
          t.fillStyle = rgba(r() < 0.5 ? "#fff6e0" : "#4a3214", 0.05 + r() * 0.08);
          t.fillRect(BX, yy, BW, 0.9);
        }
      }
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(t.canvas, 0, 0);
      c.restore();
    },
    1,
  );
}
/** The chalked year, written digit by digit and then underlined. */
function chalk(c: Ctx, ft: number, m: YearMetrics) {
  if (ft <= 2.4) return;
  c.save();
  c.beginPath();
  m.cells.forEach(([x, w], i) => {
    const v = E.inOut(seg(ft, 2.4 + i * 0.2, 2.72 + i * 0.2));
    if (v > 0) c.rect(x - 26, BY, (w + 52) * v, 200);
  });
  const u = E.inOut(seg(ft, 2.95, 3.3));
  if (u > 0) c.rect(m.left - 20, BY + 200, (m.right - m.left + 40) * u, BH - 200);
  c.clip();
  c.globalAlpha *= 0.9;
  c.drawImage(chalkLayer(), BX, BY, BW, BH);
  c.restore();
}

// ——— The slider ———

/** How long the drag to hour i takes: most of the gap since the last (the last, at midnight, all of it). */
function stepDur(i: number) {
  const gap = HOURS[i] - (i ? HOURS[i - 1] : 3.6);
  return i === 11 ? gap : Math.min(0.2, gap * 0.9);
}
function sliderX(m: YearMetrics, ft: number) {
  // the handle slides in from the card's edge as it appears, then one stop an hour
  let x = lerp(X0 - 6, m.from, E.out(seg(ft, 2.6, 3.1)));
  for (let i = 0; i < 12; i++) {
    const prev = i ? m.stops[i - 1] : m.from;
    x += (m.stops[i] - prev) * E.back(seg(ft, HOURS[i] - stepDur(i), HOURS[i]));
  }
  // and after midnight it glides off the card
  return x + (X1 + 2 - m.stops[11]) * E.inOut(seg(ft, 5.68, 6.3));
}
/** How hard the grip is held: a swell through each drag. */
function press(ft: number) {
  let p = 0;
  for (let i = 0; i < 12; i++) {
    const k = seg(ft, HOURS[i] - stepDur(i), HOURS[i] + 0.06);
    if (k > 0 && k < 1) p = Math.max(p, Math.sin(Math.PI * k));
  }
  return p;
}
/** The bare bulb flickering on. */
function bulbOn(ft: number) {
  if (ft < 0.85) return 0;
  if (ft < 0.92) return 0.9;
  if (ft < 1.0) return 0.12;
  if (ft < 1.07) return 0.75;
  if (ft < 1.16) return 0.25;
  return 1;
}
/** A label on the photo ("Before", "After"), from its left or right end. */
function pill(c: Ctx, x: number, y: number, label: string, align: "left" | "right", a: number) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= a;
  c.font = `600 32px ${FONT_UI}`;
  const w = c.measureText(label).width + 44;
  const h = 54;
  const x0 = align === "left" ? x : x - w;
  c.beginPath();
  rr(c, x0, y, w, h, h / 2);
  c.fillStyle = "rgba(14,14,18,0.58)";
  c.fill();
  c.strokeStyle = "rgba(255,255,255,0.2)";
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = "#f6f1ea";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(label, x0 + w / 2, y + h / 2 + 1);
  c.restore();
}
/** The slider: its line down the photo, and the grip (k: its scale; px: canvas pixels per unit, for its shadow). */
function handle(c: Ctx, x: number, y: number, k: number, a: number, px: number) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= a;
  // the line
  c.fillStyle = "rgba(0,0,0,0.22)";
  c.fillRect(x - 3.5, Y0, 7, CH);
  c.fillStyle = "rgba(255,255,255,0.96)";
  c.fillRect(x - 1.6, Y0, 3.2, CH);
  // the grip
  const r = 36 * k;
  c.save();
  c.shadowColor = "rgba(0,0,0,0.45)";
  c.shadowBlur = 18 * px;
  c.shadowOffsetY = 4 * px;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = "#f8f5ef";
  c.fill();
  c.restore();
  c.fillStyle = "#26262b";
  const s = r / 36;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + d * 21 * s, y);
    c.lineTo(x + d * 9 * s, y - 10 * s);
    c.lineTo(x + d * 9 * s, y + 10 * s);
    c.closePath();
    c.fill();
  }
  c.restore();
}

// ——— The studio's sign ———

/** The logo on a brass-edged plate, mounted on the wall where the year was. */
function plate(env: RoomEnv, art: LogoArt, on: number) {
  const { c, ft, s } = env;
  const k = E.out(seg(ft, INTRO, 7.45));
  if (k <= 0) return;
  const box = logoBox(art, 330, 140);
  const w = box.w + 84;
  const h = box.h + 60;
  const cx = YEAR.x;
  const cy = 503;
  const z = 1.07 - 0.07 * k;
  c.save();
  c.translate(cx, cy);
  c.scale(z, z);
  c.translate(-cx, -cy);
  c.globalAlpha = k;
  const x = cx - w / 2;
  const y = cy - h / 2;
  // standing off the wall: the shadow closes in as it meets it
  c.save();
  c.shadowColor = `rgba(40,22,8,${0.5 - 0.15 * k})`;
  c.shadowBlur = lerp(42, 16, k) * s;
  c.shadowOffsetX = lerp(4, 1, k) * s;
  c.shadowOffsetY = lerp(34, 15, k) * s;
  c.beginPath();
  rr(c, x - 9, y - 9, w + 18, h + 18, 8);
  c.fillStyle = "#8a6430";
  c.fill();
  c.restore();
  // the brass edge, then the plate in the logo's own ground, so no box shows round it
  c.beginPath();
  rr(c, x - 9, y - 9, w + 18, h + 18, 8);
  c.fillStyle = vGrad(c, y - 9, y + h + 9, [[0, "#fbe6b0"], [0.3, "#d9ad62"], [0.65, "#a97a36"], [1, "#d7ae68"]]);
  c.fill();
  c.beginPath();
  rr(c, x, y, w, h, 3);
  c.fillStyle = ground(c, art, cy, box.h);
  c.fill();
  c.strokeStyle = "rgba(90,60,20,0.35)";
  c.lineWidth = 1.2;
  c.stroke();
  drawArt(c, art, cx, cy, box.w, box.h);
  // it takes the room's light: full under the cove, falling off down the plate
  c.save();
  c.beginPath();
  rr(c, x, y, w, h, 3);
  c.clip();
  c.globalCompositeOperation = "multiply";
  c.fillStyle = vGrad(c, y, y + h, [[0, "#fff6e8"], [1, "#e6d3bb"]]);
  c.fillRect(x, y, w, h);
  c.restore();
  // warm light from the cove above
  c.save();
  c.beginPath();
  rr(c, x, y, w, h, 3);
  c.clip();
  c.fillStyle = vGrad(c, y, y + h, [[0, `rgba(255,214,150,${0.16 * on})`], [1, "rgba(255,214,150,0)"]]);
  c.fillRect(x, y, w, h);
  c.restore();
  // four standoff caps
  const ca = appear(ft, 7.25, 7.7);
  if (ca > 0)
    for (const [px, py] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) {
      c.globalAlpha = k * ca;
      const g = c.createRadialGradient(px - 2, py - 2, 0.5, px, py, 7);
      g.addColorStop(0, "#fff2c8");
      g.addColorStop(0.5, "#c89a52");
      g.addColorStop(1, "#7a5626");
      c.beginPath();
      c.arc(px, py, 6.5, 0, TAU);
      c.fillStyle = g;
      c.fill();
    }
  c.restore();
  // a glint runs along the brass once it is up
  const gl = seg(ft, 7.45, 8.25);
  if (gl > 0 && gl < 1) {
    const gx = lerp(x - 60, x + w + 60, E.inOut(gl));
    c.save();
    c.beginPath();
    rr(c, x - 9, y - 9, w + 18, h + 18, 8);
    rr(c, x, y, w, h, 3);
    c.clip("evenodd");
    c.globalCompositeOperation = "lighter";
    c.fillStyle = hGrad(c, gx - 40, gx + 40, [[0, "rgba(255,244,214,0)"], [0.5, "rgba(255,244,214,0.85)"], [1, "rgba(255,244,214,0)"]]);
    c.fillRect(gx - 40, y - 12, 80, h + 24);
    c.restore();
  }
}

// ——— The film ———

/** Every texture, made on the first frame, so none is made mid-film (the lit room at midnight). */
function warm() {
  beforeLayer();
  afterDusk();
  afterLit();
  chalkLayer();
  brassLayer("dusk");
  brassLayer("lit");
  brassLayer("hi");
}

/** The same textures leaf first, each after the ones it is painted from: the maker makes them one per idle moment. */
const TEXTURES: ReadonlyArray<() => unknown> = [
  ladderSprite,
  beforeBase,
  beforeLayer,
  plantSprite,
  afterBase,
  afterDusk,
  afterLit,
  chalkLayer,
  () => brassLayer("dusk"),
  () => brassLayer("lit"),
  () => brassLayer("hi"),
];

export const reveal: Room = {
  stars: { share: 0, to: 0 },
  prepare: () => prepareOne(TEXTURES),
  draw(env) {
    const { c, ft, t, s, art } = env;
    warm();
    const on = lit(ft, 0.9);
    night(env, NIGHT_TOP, NIGHT_FOOT, 0.32, 1140);
    if (on > 0) glow(c, 540, 650, 760, "#ffae55", 0.09 * on);
    const show = appear(ft, 0.3, 1.0);
    if (show <= 0) return;
    const m = yearMetrics(c);
    const zoom = 1.035 - 0.035 * E.out(seg(ft, 0.3, 2.6));
    c.save();
    c.translate(540, 640);
    c.scale(zoom, zoom);
    c.translate(-540, -640);
    c.globalAlpha = show;
    // the card lifts off the night
    c.save();
    c.shadowColor = "rgba(0,0,0,0.7)";
    c.shadowBlur = 40 * s;
    c.shadowOffsetY = 16 * s;
    c.beginPath();
    rr(c, X0, Y0, CW, CH, CR);
    c.fillStyle = "#101014";
    c.fill();
    c.restore();

    const sx = sliderX(m, ft);
    c.save();
    c.beginPath();
    rr(c, X0, Y0, CW, CH, CR);
    c.clip();
    if (sx < X1) {
      // BEFORE, right of the slider
      c.save();
      c.beginPath();
      c.rect(sx, Y0, X1 - sx, CH);
      c.clip();
      c.drawImage(beforeLayer(), X0, Y0, CW, CH);
      const b = bulbOn(ft);
      if (b < 1) {
        c.fillStyle = `rgba(5,6,9,${0.84 * (1 - b)})`;
        c.fillRect(X0, Y0, CW, CH);
      }
      chalk(c, ft, m);
      if (b > 0) {
        additive(c, () => {
          glow(c, 540, 356, 230, "#f3efe4", 0.36 * b);
          glow(c, 540, 356, 46, "#ffffff", 0.9 * b);
        });
        ell(c, 540, 357, 10, 12.5, rgba("#fffdf6", b));
      }
      c.restore();
    }
    if (sx > X0) {
      // AFTER, left of it
      c.save();
      c.beginPath();
      c.rect(X0, Y0, sx - X0, CH);
      c.clip();
      c.drawImage(afterDusk(), X0, Y0, CW, CH);
      if (on > 0) {
        c.globalAlpha = show * on;
        c.drawImage(afterLit(), X0, Y0, CW, CH);
        c.globalAlpha = show;
      }
      const ya = yearLeft(env);
      if (ya > 0) {
        c.globalAlpha = show * ya;
        c.drawImage(brassLayer("dusk"), BX, BY, BW, BH);
        if (on > 0) {
          c.globalAlpha = show * ya * on;
          c.drawImage(brassLayer("lit"), BX, BY, BW, BH);
        }
        // a glint crosses the letters as the lights come up
        const gk = seg(ft, 5.72, 6.6);
        if (gk > 0 && gk < 1) {
          const gx = lerp(m.left - 90, m.right + 90, E.inOut(gk));
          c.save();
          c.beginPath();
          poly(c, [[gx - 26, 420], [gx + 18, 420], [gx - 12, 600], [gx - 56, 600]], true);
          c.clip();
          c.globalCompositeOperation = "lighter";
          c.globalAlpha = show * ya * 0.85 * Math.sin(Math.PI * gk);
          c.drawImage(brassLayer("hi"), BX, BY, BW, BH);
          c.restore();
        }
        c.globalAlpha = show;
      }
      if (on > 0) {
        additive(c, () => {
          glow(c, GLOBE[0], GLOBE[1], 280, "#ffc994", 0.15 * on);
          glow(c, LAMP[0], LAMP[1] + 10, 210, "#ffc48a", 0.13 * on);
          glow(c, YEAR.x, 470, 330, "#ffc785", 0.08 * on * ya);
        });
        motes(c, "#ffdcaa", t, [300, 860, 380, 780], 14, 0.4 * on, 9);
      }
      c.restore();
    }
    if (art) plate(env, art, on);
    c.restore();
    // the card's edge
    c.beginPath();
    rr(c, X0 + 0.75, Y0 + 0.75, CW - 1.5, CH - 1.5, CR);
    c.strokeStyle = "rgba(255,255,255,0.14)";
    c.lineWidth = 1.5;
    c.stroke();
    // Before / After, and the slider
    const pa = appear(ft, 2.0, 2.7);
    pill(c, X0 + 24, Y0 + 24 - (1 - pa) * 10, "After", "left", pa);
    pill(c, X1 - 24, Y0 + 24 - (1 - pa) * 10, "Before", "right", pa * (1 - seg(ft, 5.9, 6.3)));
    const sa = appear(ft, 2.6, 3.1) * (1 - seg(ft, 6.1, 6.45));
    handle(c, sx, 640, E.back(seg(ft, 2.6, 3.05)) * (1 + 0.1 * press(ft)), sa, s);
    c.restore();

    // twelve dots under the card: one for each stop
    const da = appear(ft, 2.8, 3.4) * (1 - seg(ft, 6.6, 7.6));
    if (da > 0)
      for (let i = 0; i < 12; i++) {
        const hk = hour(ft, i, 0.25);
        const dx = 540 + (i - 5.5) * 26;
        c.globalAlpha = da;
        if (hk > 0) additive(c, () => glow(c, dx, 1084, 20, DOT_GLOW, 0.5 * hk));
        c.beginPath();
        c.arc(dx, 1084, 4.2 + 1.4 * hk, 0, TAU);
        c.fillStyle = hk > 0 ? rgba(mix(DOT, DOT_LIT, hk), 0.35 + 0.65 * hk) : rgba(DOT, 0.28);
        c.fill();
        c.globalAlpha = 1;
      }
  },
};
