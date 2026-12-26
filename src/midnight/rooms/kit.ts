/**
 * What the ten rooms are drawn with: the film's clock, cached material textures
 * (travertine, plaster, terrazzo, marble, timber, linen), paths, light, the year, and
 * the studio's logo on a plate. Everything is in frame units (1080×1920): the renderer
 * sets the transform. Pure in time and seeded, never Math.random, so the page and the
 * exported video are the same frames.
 */
import type { Milestones } from "../../../shared/milestones.ts";
import type { LogoArt } from "../../greeting/logo.ts";
import { mulberry32 } from "../../greeting/random.ts";
import { hexRgb, type FilmPalette } from "../palettes.ts";
import { plateFor, tracePlate, type Plate } from "../plate.ts";
import { MIDNIGHT, T, clamp01, hourTimes, type Rgb } from "../timeline.ts";

export { MIDNIGHT, clamp01, mulberry32, tracePlate, type LogoArt, type Plate, type Rgb };

export const W = 1080;
export const H = 1920;
export const TAU = Math.PI * 2;
export const FONT_DISPLAY = '"Bodoni Moda", Eczar, Georgia, serif';
export const FONT_UI = '"Anek Latin", Eczar, system-ui, sans-serif';

/** What a room is drawn with at one moment. */
export interface RoomEnv {
  /** In frame units. */
  c: CanvasRenderingContext2D;
  /** Canvas pixels per frame unit, for shadows (which the transform doesn't scale). */
  s: number;
  /** Free-running seconds: the loops that keep going on the held last frame. */
  t: number;
  /** The film's clock (held at its end): the choreography. */
  ft: number;
  pal: FilmPalette;
  /** The studio's logo, once it has loaded; null with none (the year then stays). */
  art: LogoArt | null;
  /** The canvas's left and right edges in frame units: walls run off the frame on a wide screen. */
  left: number;
  right: number;
  /** The canvas's top and bottom edges in frame units (a tall screen shows more above and below the frame). The renderer always gives them. */
  top?: number;
  bottom?: number;
  /**
   * On the maker the film is kept inside its card's window: a film with a page of its own (the
   * Concept Sketch's paper) fills the window to its edges. Everywhere else it keeps to its frame,
   * so the greeting page around it stays the dark sky its buttons are drawn for.
   */
  windowed?: boolean;
  /** A studio's own numbers, for the film made of them (the Full House); the other rooms ignore them. */
  numbers?: Milestones;
}

export interface Room {
  /** The night's stars in this room: what share of them show, and how far down the frame. */
  stars: { share: number; to: number };
  draw(env: RoomEnv): void;
  /**
   * A film whose first frame paints many textures (Before & After's take half a second) makes
   * them one per call instead, for the maker's warm-up in idle time: true while it made one.
   */
  prepare?(): boolean;
}

// ——— The clock ———

export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const E = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  /** Out, with a small overshoot. */
  back: (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2),
};
/** When each of the twelve hours lights; the twelfth is midnight. */
export const HOURS = hourTimes();
/** When the logo begins to take its place. */
export const INTRO = 6.6;

export const appear = (ft: number, a: number, b: number) => E.out(seg(ft, a, b));
/** How lit hour `i` (0 to 11) is. */
export const hour = (ft: number, i: number, d = 0.3) => E.out(seg(ft, HOURS[i]!, HOURS[i]! + d));
/** The share of the twelve hours that are lit. */
export const hoursLit = (ft: number) => HOURS.reduce((sum, _, i) => sum + hour(ft, i) / 12, 0);
/** How far the room has lit up since midnight struck. */
export const lit = (ft: number, over = 0.9) => appear(ft, MIDNIGHT, MIDNIGHT + over);

// ——— Colour ———

export type Colour = Rgb | string;
export const rgbOf = (c: Colour): Rgb => (typeof c === "string" ? hexRgb(c) : c);
export const rgba = (c: Colour, a: number) => {
  const [r, g, b] = rgbOf(c);
  return `rgba(${r},${g},${b},${clamp01(a)})`;
};
export const mix = (a: Colour, b: Colour, k: number): Rgb => {
  const A = rgbOf(a);
  const B = rgbOf(b);
  return [Math.round(lerp(A[0], B[0], k)), Math.round(lerp(A[1], B[1], k)), Math.round(lerp(A[2], B[2], k))];
};
export const metalOf = (pal: FilmPalette): Rgb => pal.metal ?? [196, 150, 84];
export const bodyOf = (pal: FilmPalette): Rgb => pal.body ?? [96, 72, 66];

// ——— Cached surfaces ———

/** Cached surfaces are painted at this scale to keep memory low; always drawn back at their full size. */
export const RES = 0.62;
/** The oldest go first: the studio steps through all ten rooms. */
const MAX_LAYERS = 16;
const layers = new Map<string, HTMLCanvasElement>();
type Painter = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** Textures begun and not finished: the canvas each is on, its parts, and the next of them. */
const begun = new Map<string, { cv: HTMLCanvasElement; parts: readonly Painter[]; next: number }>();
/** While `prepareOne` is asking: a texture paints only the next of its parts. */
let stepping = false;
/** How many parts have been painted: `prepareOne` tells by it whether a call painted one. */
let painted = 0;

/**
 * For a room's `prepare` (a page that has just opened, in idle time): paints the next part of the first
 * of these textures that isn't done, and says whether there was one. List them leaf first, a texture
 * after the ones it is painted from.
 */
export function prepareOne(makers: ReadonlyArray<() => unknown>): boolean {
  stepping = true;
  try {
    for (const make of makers) {
      const before = painted;
      make();
      if (painted > before) return true;
    }
  } finally {
    stepping = false;
  }
  return false;
}

/** A texture painted once and kept. One that takes long to paint may be given in parts, painted in order. */
export function layer(key: string, w: number, h: number, paint: Painter | readonly Painter[]): HTMLCanvasElement {
  const known = layers.get(key);
  if (known) {
    layers.delete(key);
    layers.set(key, known);
    return known;
  }
  let it = begun.get(key);
  if (!it) begun.set(key, (it = { cv: document.createElement("canvas"), parts: typeof paint === "function" ? [paint] : paint, next: 0 }));
  const { cv, parts } = it;
  // read back once for its grain: kept in memory, a texture's readback doesn't wait on the GPU
  // (that wait was most of the stall when the maker's deck landed on a room for the first time)
  const c = cv.getContext("2d", { willReadFrequently: true });
  if (c) {
    if (it.next === 0) {
      cv.width = Math.ceil(w * RES);
      cv.height = Math.ceil(h * RES);
      // to the canvas's last pixel: a part-covered edge would show as a seam where walls are mirrored
      c.scale(cv.width / w, cv.height / h);
    }
    do parts[it.next]!(c, w, h);
    while (++it.next < parts.length && !stepping);
    painted++;
    if (it.next < parts.length) {
      // a canvas saves its strokes up until something reads it: read, so that this part is paid for now and not by the last
      c.getImageData(0, 0, 1, 1);
      return cv;
    }
  }
  begun.delete(key);
  // handed to a plain canvas, which the GPU keeps: one the CPU keeps is sent over again on every frame it is drawn
  const kept = document.createElement("canvas");
  kept.width = cv.width;
  kept.height = cv.height;
  kept.getContext("2d")?.drawImage(cv, 0, 0);
  layers.set(key, kept);
  if (layers.size > MAX_LAYERS) layers.delete(layers.keys().next().value!);
  return kept;
}

function grain(c: CanvasRenderingContext2D, amount: number, seed: number) {
  for (const band of grainBands(amount, seed, 1)) band(c);
}

/** The same grain, laid in `n` bands down the canvas, for a texture painted in parts. */
function grainBands(amount: number, seed: number, n: number): Array<(c: CanvasRenderingContext2D) => void> {
  const r = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => (c) => {
    const { width, height } = c.canvas;
    const y0 = Math.round((height * i) / n);
    grainBand(c, amount, r, y0, width, Math.round((height * (i + 1)) / n) - y0);
  });
}

function grainBand(c: CanvasRenderingContext2D, amount: number, r: () => number, y0: number, width: number, height: number) {
  try {
    const img = c.getImageData(0, y0, width, height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const k = (r() - 0.5) * amount;
      d[i] = d[i]! + k;
      d[i + 1] = d[i + 1]! + k;
      d[i + 2] = d[i + 2]! + k;
    }
    c.putImageData(img, 0, y0);
  } catch {
    // an oversized canvas just goes without grain
  }
}

/** In parts, since it is the wall of the film the studio opens on. */
export function travertine(key: string, w: number, h: number, base: string) {
  const r = mulberry32(41);
  const veins = (from: number, to: number): Painter => (c) => {
    if (from === 0) {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
    }
    for (let i = from; i < to; i++) {
      const y = r() * h;
      const th = 2 + r() * r() * 26;
      const light = r() < 0.5;
      c.fillStyle = light ? rgba("#fff1d8", 0.04 + r() * 0.12) : rgba("#5a3c22", 0.04 + r() * 0.12);
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 90) c.lineTo(x, y + Math.sin(x / 140 + i) * 5 + (r() - 0.5) * 6);
      for (let x = w; x >= 0; x -= 90) c.lineTo(x, y + th + Math.sin(x / 110 + i * 2) * 4);
      c.closePath();
      c.fill();
    }
  };
  const pores: Painter = (c) => {
    for (let i = 0; i < 450; i++) {
      c.fillStyle = rgba("#3a2412", 0.18 + r() * 0.3);
      c.beginPath();
      c.ellipse(r() * w, r() * h, 1.5 + r() * r() * 11, 0.8 + r() * 2.2, 0, 0, TAU);
      c.fill();
    }
  };
  return layer(key, w, h, [veins(0, 64), veins(64, 128), veins(128, 190), pores, pores, ...grainBands(14, 42, 6)]);
}

export function plaster(key: string, w: number, h: number, base: string, seed = 7) {
  return layer(key, w, h, (c) => {
    const r = mulberry32(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = r() * w;
      const y = r() * h;
      const rx = 30 + r() * 130;
      c.fillStyle = r() < 0.5 ? rgba("#ffffff", 0.012 + r() * 0.028) : rgba("#000000", 0.014 + r() * 0.04);
      c.beginPath();
      c.ellipse(x, y, rx, rx * (0.2 + r() * 0.3), (r() - 0.5) * 1.6, 0, TAU);
      c.fill();
    }
    grain(c, 12, seed + 1);
  });
}

export function terrazzo(key: string, w: number, h: number, base: string, chips: readonly string[], seed = 13) {
  return layer(key, w, h, (c) => {
    const r = mulberry32(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 3 + Math.pow(r(), 4) * 26;
      const n = 3 + Math.floor(r() * 4);
      const a0 = r() * TAU;
      c.fillStyle = rgba(chips[Math.floor(r() * chips.length)]!, 0.55 + r() * 0.4);
      c.beginPath();
      for (let j = 0; j < n; j++) {
        const a = a0 + (j / n) * TAU;
        const reach = s * (0.55 + r() * 0.6);
        const px = x + Math.cos(a) * reach;
        const py = y + Math.sin(a) * reach;
        if (j) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.closePath();
      c.fill();
    }
    grain(c, 8, seed + 1);
  });
}

export function marble(key: string, w: number, h: number, base: string, vein: string, seed = 3) {
  return layer(key, w, h, (c) => {
    const r = mulberry32(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      let x = r() * w;
      let y = r() * h;
      let a = r() * TAU;
      c.strokeStyle = rgba(vein, 0.12 + r() * 0.35);
      c.lineWidth = 0.6 + r() * r() * 4;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 26; j++) {
        a += (r() - 0.5) * 0.9;
        x += Math.cos(a) * w * 0.04;
        y += Math.sin(a) * h * 0.04;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    grain(c, 8, seed + 1);
  });
}

export function wood(key: string, w: number, h: number, base: string, seed = 5) {
  const lines: Painter = (c) => {
    const r = mulberry32(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w / 2.4; i++) {
      const x = r() * w;
      const ph = r() * TAU;
      const amp = r() * 5;
      c.strokeStyle = r() < 0.6 ? rgba("#1c0c04", 0.08 + r() * 0.22) : rgba("#ffd9a8", 0.05 + r() * 0.12);
      c.lineWidth = 0.7 + r() * 2.6;
      c.beginPath();
      for (let y = 0; y <= h; y += 18) {
        const px = x + Math.sin(y / 95 + ph) * amp;
        if (y) c.lineTo(px, y);
        else c.moveTo(px, y);
      }
      c.stroke();
    }
  };
  return layer(key, w, h, [lines, ...grainBands(10, seed + 1, 2)]);
}

export function linen(key: string, w: number, h: number, base: string, seed = 9) {
  return layer(key, w, h, (c) => {
    const r = mulberry32(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      c.fillStyle = r() < 0.5 ? rgba("#ffffff", r() * 0.05) : rgba("#000000", r() * 0.09);
      c.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 4) {
      c.fillStyle = r() < 0.5 ? rgba("#ffffff", r() * 0.04) : rgba("#000000", r() * 0.08);
      c.fillRect(x, 0, 2, h);
    }
    grain(c, 10, seed + 1);
  });
}

/** A surface from y0 to y1 across the frame that melts into the sky at its top and foot. */
export function wall(key: string, texture: () => HTMLCanvasElement, y0: number, y1: number, fadeTop = 190, fadeBottom = 130) {
  return layer(`wall:${key}`, W, H, (c) => {
    const h = y1 - y0;
    c.drawImage(texture(), 0, y0, W, h);
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = vGrad(c, y0, y1, [
      [0, "rgba(0,0,0,0)"],
      [fadeTop / h, "#000"],
      [1 - fadeBottom / h, "#000"],
      [1, "rgba(0,0,0,0)"],
    ]);
    c.fillRect(0, y0, W, h);
  });
}

/** Lay a wall in the frame, mirrored on past its edges to the canvas's, so a wide screen shows no seam. */
export function layWall(env: RoomEnv, cv: HTMLCanvasElement, a = 1) {
  const { c, left, right } = env;
  c.save();
  c.globalAlpha *= clamp01(a);
  c.drawImage(cv, 0, 0, W, H);
  for (let k = 1; -(k - 1) * W > left; k++) tile(c, cv, -k * W, k % 2 === 1);
  for (let k = 1; k * W < right; k++) tile(c, cv, k * W, k % 2 === 1);
  c.restore();
}

function tile(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, mirrored: boolean) {
  if (!mirrored) return c.drawImage(cv, x, 0, W, H);
  c.save();
  c.translate(x + W, 0);
  c.scale(-1, 1);
  c.drawImage(cv, 0, 0, W, H);
  c.restore();
}

/** A wash of shadow over a wall, soft at its top and foot so no edge shows against the sky. */
export function shade(env: RoomEnv, col: Colour, a: number) {
  const { c, left, right } = env;
  c.fillStyle = vGrad(c, 130, 1100, [
    [0, rgba(col, 0)],
    [0.19, rgba(col, a)],
    [0.86, rgba(col, a)],
    [1, rgba(col, 0)],
  ]);
  const x = Math.min(0, left);
  c.fillRect(x, 130, Math.max(W, right) - x, 970);
}

// ——— Paths and light ———

/** A rounded rectangle's path; radii clockwise from the top left. */
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number]) {
  const [tl, tr, br, bl] = typeof r === "number" ? [r, r, r, r] : r;
  c.moveTo(x + tl, y);
  c.arcTo(x + w, y, x + w, y + h, tr);
  c.arcTo(x + w, y + h, x, y + h, br);
  c.arcTo(x, y + h, x, y, bl);
  c.arcTo(x, y, x + w, y, tl);
  c.closePath();
}

/** An arched opening's outline: up the left side, over the half-circle, down the right. */
export function archPath(c: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number) {
  const r = (x1 - x0) / 2;
  c.moveTo(x0, bottom);
  c.lineTo(x0, top + r);
  c.arc(x0 + r, top + r, r, Math.PI, 0);
  c.lineTo(x1, bottom);
}

export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: Colour, a: number) {
  if (a <= 0.002 || r <= 1) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.38));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** A soft oval glow: a round one squashed to `ry`. */
export function oval(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: Colour, a: number) {
  if (a <= 0.002) return;
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  glow(c, 0, 0, rx, col, a);
  c.restore();
}

export type Stops = ReadonlyArray<readonly [number, string]>;
export function vGrad(c: CanvasRenderingContext2D, y0: number, y1: number, stops: Stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
export function hGrad(c: CanvasRenderingContext2D, x0: number, x1: number, stops: Stops) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

/** A brushed-metal gradient across a box, in the room's metal. */
export function brass(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, pal: FilmPalette) {
  const b = metalOf(pal);
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba(mix(b, "#fff2cc", 0.55), 1));
  g.addColorStop(0.3, rgba(b, 1));
  g.addColorStop(0.52, rgba(mix(b, "#fff2cc", 0.4), 1));
  g.addColorStop(0.72, rgba(mix(b, "#3a2408", 0.35), 1));
  g.addColorStop(1, rgba(mix(b, "#fff2cc", 0.2), 1));
  return g;
}

export type Pts = ReadonlyArray<readonly [number, number]>;

/** Draw a polyline as far as k (0 to 1) of its length; returns the pen's place while it draws. */
export function partial(c: CanvasRenderingContext2D, pts: Pts, k: number): readonly [number, number] | null {
  if (k <= 0) return null;
  let total = 0;
  const len: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    len.push(d);
    total += d;
  }
  let left = total * clamp01(k);
  c.beginPath();
  c.moveTo(pts[0]![0], pts[0]![1]);
  let head = pts[0]!;
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = len[i - 1] || 1;
    const f = Math.min(1, left / d);
    head = [lerp(pts[i - 1]![0], pts[i]![0], f), lerp(pts[i - 1]![1], pts[i]![1], f)];
    c.lineTo(head[0], head[1]);
    left -= d;
  }
  c.stroke();
  return k < 1 ? head : null;
}

export const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n = 36, ry = r): Array<[number, number]> =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + ry * Math.sin(a)];
  });

export function additive(c: CanvasRenderingContext2D, paint: () => void) {
  c.save();
  c.globalCompositeOperation = "lighter";
  paint();
  c.restore();
}

export function stroke(c: CanvasRenderingContext2D, style: string | CanvasGradient, width: number) {
  c.strokeStyle = style;
  c.lineWidth = width;
}

export function dropShadow(c: CanvasRenderingContext2D, s: number, blur = 34, y = 16, a = 0.55) {
  c.shadowColor = `rgba(0,0,0,${a})`;
  c.shadowBlur = blur * s;
  c.shadowOffsetY = y * s;
}

/** A brass pin's head, or a stud on an arch. */
export function pin(c: CanvasRenderingContext2D, x: number, y: number, r: number, pal: FilmPalette) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = brass(c, x - r, y - r, x + r, y + r, pal);
  c.fill();
  c.beginPath();
  c.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, TAU);
  c.fillStyle = "rgba(255,248,224,.85)";
  c.fill();
}

/** Fine dust or motes rising through light. */
export function motes(c: CanvasRenderingContext2D, col: Colour, t: number, box: { x0: number; x1: number; y0: number; y1: number; n?: number; a?: number; seed?: number }) {
  const { x0, x1, y0, y1, n = 26, a = 0.5, seed = 5 } = box;
  if (a <= 0.002) return;
  const r = mulberry32(seed);
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const v = 8 + r() * 16;
    const off = r() * (y1 - y0);
    const ph = r() * TAU;
    const size = 1.4 + r() * 2.2;
    const k = (off + t * v) % (y1 - y0);
    const y = y1 - k;
    const fade = Math.min(1, k / 70, (y1 - y0 - k) / 90);
    c.fillStyle = rgba(col, a * fade * (0.55 + 0.45 * Math.sin(t * 1.6 + ph)));
    c.beginPath();
    c.arc(x + 12 * Math.sin(t * 0.35 + ph), y, size, 0, TAU);
    c.fill();
  }
  c.restore();
}

// ——— The year: 2026 until midnight, then the 6 rolls to a 7 ———

export function drawYear(
  env: RoomEnv,
  x: number,
  y: number,
  size: number,
  { color, warm, glowCol, alpha = 1, carve = false }: { color: Colour; warm?: Colour; glowCol?: Colour; alpha?: number; carve?: boolean },
) {
  if (alpha <= 0) return;
  const { c, ft, s } = env;
  const roll = E.inOut(seg(ft, T.roll[0], T.roll[1]));
  const on = E.out(seg(ft, MIDNIGHT, MIDNIGHT + 0.5));
  c.save();
  c.font = `600 ${size}px ${FONT_DISPLAY}`;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  const w202 = c.measureText("202").width;
  const w6 = c.measureText("6").width;
  const w7 = c.measureText("7").width;
  const left = x - (w202 + lerp(w6, w7, roll)) / 2;
  const base = y + size * 0.34;
  const face = rgba(mix(color, warm ?? color, on), alpha);
  const paint = (dx: number, dy: number, fill: string) => {
    c.fillStyle = fill;
    c.fillText("202", left + dx, base + dy);
    c.save();
    c.beginPath();
    c.rect(left + w202 - 4, base - size * 0.86, Math.max(w6, w7) + 12, size * 1.08);
    c.clip();
    if (roll < 1) {
      c.globalAlpha = 1 - roll;
      c.fillText("6", left + w202 + dx, base + dy - roll * size * 0.9);
    }
    if (roll > 0) {
      c.globalAlpha = roll;
      c.fillText("7", left + w202 + dx, base + dy + (1 - roll) * size * 0.9);
    }
    c.restore();
  };
  // carved into the material: a shadow above, light below
  if (carve) {
    paint(-3, -3, rgba("#000000", 0.45 * alpha));
    paint(3, 3, rgba("#ffffff", 0.28 * alpha));
  }
  if (glowCol && on > 0) {
    c.shadowColor = rgba(glowCol, 0.6 * on * alpha);
    c.shadowBlur = 30 * s;
  }
  paint(0, 0, face);
  c.restore();
}

/** With a logo, how much of the year is left as it gives way; with none, the year stays. */
export const yearLeft = (env: RoomEnv, from: number, to: number) => (env.art ? 1 - seg(env.ft, from, to) : 1);

/** A card turning over to the logo: its front until halfway, then its back. With no logo it doesn't turn. */
export function flip(env: RoomEnv, from = INTRO, to = 7.7) {
  const k = env.art ? E.inOut(seg(env.ft, from, to)) : 0;
  return { sx: Math.max(0.015, Math.abs(Math.cos(k * Math.PI))), back: k > 0.5 };
}

// ——— The studio's logo ———

/** The logo's size contain-fitted in a box. */
export function logoBox(art: LogoArt, maxW: number, maxH: number) {
  const k = Math.min(maxW / art.crop.w, maxH / art.crop.h);
  return { w: art.crop.w * k, h: art.crop.h * k };
}

/** The logo, contain-fitted in a box centred on (x, y): whole, never cut; a background of its own feathered at its edges. */
export function drawArt(c: CanvasRenderingContext2D, art: LogoArt, x: number, y: number, w: number, h: number, a = 1) {
  if (a <= 0) return;
  const box = logoBox(art, w, h);
  c.save();
  c.globalAlpha *= clamp01(a);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  const { crop } = art;
  if (art.face) c.drawImage(art.face, x - box.w / 2, y - box.h / 2, box.w, box.h);
  else c.drawImage(art.image, crop.x, crop.y, crop.w, crop.h, x - box.w / 2, y - box.h / 2, box.w, box.h);
  c.restore();
}

/**
 * What a card or plate under the logo is filled with: the logo's own background, so no box
 * shows inside it (a shading one lined up with the logo, centred at `y` and `h` tall), or
 * the ivory or night plate for a logo on clear pixels.
 */
export function ground(c: CanvasRenderingContext2D, art: LogoArt, y: number, h: number): string | CanvasGradient {
  if (!art.ground) return art.disc;
  const top = y - h / 2 - (art.crop.y / art.crop.h) * h;
  return vGrad(c, top, top + (art.height / art.crop.h) * h, [
    [0, art.ground.top],
    [1, art.ground.bottom],
  ]);
}

/** Whether a CSS colour ("#rrggbb" or "rgb(…)") is dark. */
export function isDark(css: string): boolean {
  const [r, g, b] = css.startsWith("#") ? hexRgb(css) : (css.match(/\d+/g) ?? []).map(Number);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 110;
}

/** A plate shaped to the logo (medallion, long pill or arch), as large as the room allows. */
export function plate(art: LogoArt, size = 220, w = 340, h = 240): Plate {
  return plateFor(art.crop.w, art.crop.h, { size, w, h });
}

export function fillPlate(c: CanvasRenderingContext2D, pl: Plate, fill: string | CanvasGradient) {
  c.beginPath();
  tracePlate(c, pl);
  c.fillStyle = fill;
  c.fill();
}

export function rimPlate(c: CanvasRenderingContext2D, pl: Plate, style: string | CanvasGradient, width: number, grow = 0) {
  c.beginPath();
  tracePlate(c, pl, grow);
  stroke(c, style, width);
  c.stroke();
}

export function plateLogo(c: CanvasRenderingContext2D, art: LogoArt, pl: Plate, a = 1) {
  drawArt(c, art, pl.logo.x, pl.logo.y, pl.logo.w, pl.logo.h, a);
}
