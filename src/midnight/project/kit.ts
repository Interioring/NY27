/**
 * What the six project films are drawn with (the Concept Sketch, the Floor Plan, the Colour of
 * the Year, the Model, the Lit Shelf and Before & After, the user's choice of 21 Dec 2026): the
 * film's clock, colour, light, paths, cached surfaces and the rolling year, as the approved
 * prototypes drew them. Everything is in frame units (1080×1920): the renderer sets the
 * transform. Pure in time and seeded, never Math.random, so the page and the video agree.
 *
 * The rooms' own kit (../rooms/kit.ts) gives the shapes these share with the ten rooms: the
 * room's moment (`RoomEnv`), and the studio's logo (`logoBox`, `drawArt`, `ground`).
 */
import type { LogoArt } from "../../greeting/logo.ts";
import { mulberry32 } from "../../greeting/random.ts";
import { MIDNIGHT, T, clamp01, hourTimes, type Rgb } from "../timeline.ts";
import { FONT_DISPLAY, FONT_UI, drawArt, ground, logoBox, type Room, type RoomEnv } from "../rooms/kit.ts";

export { FONT_DISPLAY, FONT_UI, MIDNIGHT, clamp01, drawArt, ground, logoBox, mulberry32 };
export type { LogoArt, Rgb, Room, RoomEnv };

export const W = 1080;
export const H = 1920;
export const TAU = Math.PI * 2;
/** The designer's hand: the sketch's notes and the before photo's chalk. Self-hosted (public/fonts). */
export const FONT_HAND = '"Architects Daughter", "Anek Latin", cursive';
/** When the logo begins to take the year's place. */
export const INTRO = 6.6;
export const DURATION = 14;

// ——— The clock ———

export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const E = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  /** Out, with a small overshoot. */
  back: (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2),
  expo: (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  sine: (x: number) => -(Math.cos(Math.PI * x) - 1) / 2,
};
/** When each of the twelve hours lights (the hour bead quickening towards midnight); the twelfth is midnight. */
export const HOURS = hourTimes();
export const appear = (ft: number, a: number, b: number) => E.out(seg(ft, a, b));
/** How lit hour `i` (0 to 11) is. */
export const hour = (ft: number, i: number, d = 0.3) => E.out(seg(ft, HOURS[i]!, HOURS[i]! + d));
/** How far the room has lit up since midnight struck. */
export const lit = (ft: number, over = 0.9) => appear(ft, MIDNIGHT, MIDNIGHT + over);
/** With a logo, how much of the year is left as it gives way; with none, the year stays. */
export const yearLeft = (env: RoomEnv, a = 6.45, b = 6.85) => (env.art ? 1 - seg(env.ft, a, b) : 1);

// ——— Colour ———

export type Colour = string | Rgb | readonly number[];

/** "#rgb", "#rrggbb" or [r, g, b] as [r, g, b]. */
export function rgb(c: Colour): Rgb {
  if (typeof c !== "string") return [c[0]!, c[1]!, c[2]!];
  let h = c.replace("#", "");
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (c: Colour, a: number) => {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${clamp01(a)})`;
};
export const mix = (a: Colour, b: Colour, k: number): Rgb => {
  const A = rgb(a);
  const B = rgb(b);
  return [Math.round(lerp(A[0], B[0], k)), Math.round(lerp(A[1], B[1], k)), Math.round(lerp(A[2], B[2], k))];
};
export const css = (c: Colour) => rgba(c, 1);

// ——— Light ———

export function additive(c: CanvasRenderingContext2D, paint: () => void) {
  c.save();
  c.globalCompositeOperation = "lighter";
  paint();
  c.restore();
}

/** A soft round light: bright at its heart, falling off over four stops. */
export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: Colour, a: number) {
  if (!(a > 0) || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.3, rgba(col, a * 0.5));
  g.addColorStop(0.65, rgba(col, a * 0.14));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** An elliptical pool of light (rx wide, ry tall). */
export function pool(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: Colour, a: number) {
  if (!(a > 0)) return;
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

/** A shadow in frame units (`s`: canvas pixels per unit, since shadows ignore the transform). */
export function shadow(c: CanvasRenderingContext2D, col: string, blur: number, dx = 0, dy = 0, s = 1) {
  c.shadowColor = col;
  c.shadowBlur = blur * s;
  c.shadowOffsetX = dx * s;
  c.shadowOffsetY = dy * s;
}
export function noShadow(c: CanvasRenderingContext2D) {
  c.shadowColor = "transparent";
  c.shadowBlur = 0;
  c.shadowOffsetX = 0;
  c.shadowOffsetY = 0;
}

// ——— Paths ———

export type Pt = readonly [number, number] | readonly number[];

/** A rounded rectangle's path, its radius kept within the box. */
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function poly(c: CanvasRenderingContext2D, pts: ReadonlyArray<Pt>, close?: boolean) {
  c.moveTo(pts[0]![0]!, pts[0]![1]!);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i]![0]!, pts[i]![1]!);
  if (close) c.closePath();
}

export function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** Strokes a polyline up to share k of its length; returns the pen's point while it is still drawing. */
export function partial(c: CanvasRenderingContext2D, pts: ReadonlyArray<Pt>, k: number): [number, number] | null {
  if (k <= 0 || pts.length < 2) return null;
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![1]! - pts[i - 1]![1]!);
    lens.push(l);
    total += l;
  }
  const goal = total * clamp01(k);
  let run = 0;
  let head: [number, number] | null = null;
  c.beginPath();
  c.moveTo(pts[0]![0]!, pts[0]![1]!);
  for (let j = 1; j < pts.length; j++) {
    const L = lens[j - 1]!;
    if (run + L >= goal) {
      const f = L ? (goal - run) / L : 0;
      head = [lerp(pts[j - 1]![0]!, pts[j]![0]!, f), lerp(pts[j - 1]![1]!, pts[j]![1]!, f)];
      c.lineTo(head[0], head[1]);
      break;
    }
    c.lineTo(pts[j]![0]!, pts[j]![1]!);
    run += L;
  }
  c.stroke();
  return k < 1 ? head : null;
}

/** A hand-drawn line: seeded wobble, slight overshoot at both ends (the way designers sketch). */
export function handLine(x0: number, y0: number, x1: number, y1: number, seed: number, wob?: number | null, over?: number | null): Array<[number, number]> {
  const r = mulberry32(seed);
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const o = over == null ? 10 : over;
  const a = [x0 - ux * o * r(), y0 - uy * o * r()] as const;
  const b = [x1 + ux * o * (0.5 + r()), y1 + uy * o * (0.5 + r())] as const;
  const n = Math.max(2, Math.round(len / 40));
  const pts: Array<[number, number]> = [];
  const w = wob == null ? 2.2 : wob;
  const ph = r() * TAU;
  const bow = (r() - 0.5) * len * 0.012;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const off = Math.sin(k * Math.PI) * bow + Math.sin(k * 7 + ph) * w * 0.5;
    pts.push([lerp(a[0], b[0], k) - uy * off, lerp(a[1], b[1], k) + ux * off]);
  }
  return pts;
}

// ——— Cached surfaces ———

/** The oldest go first; the maker keeps a film and both its neighbours ready, about forty textures at most. */
const MAX_LAYERS = 48;
const layers = new Map<string, HTMLCanvasElement>();
/** How many textures have been painted: `prepareOne` tells by it whether a call painted one. */
let painted = 0;
let latest: HTMLCanvasElement | null = null;
/** The texture painted last: a film that draws a corner of it at once hands it to the GPU there and then, and not all of them together later. */
export const justPainted = () => latest;

/** Hands a painted texture to the GPU, and keeps it. */
function keep(key: string, cv: HTMLCanvasElement): HTMLCanvasElement {
  const gpu = document.createElement("canvas");
  gpu.width = cv.width;
  gpu.height = cv.height;
  gpu.getContext("2d")?.drawImage(cv, 0, 0);
  layers.set(key, gpu);
  if (layers.size > MAX_LAYERS) layers.delete(layers.keys().next().value!);
  painted++;
  latest = gpu;
  return gpu;
}

/**
 * A texture painted once (at `res` of its size, to keep memory low) and drawn back at its full
 * size. It is painted where its grain can read it back, then copied to a plain canvas for the
 * GPU: a pattern made from a canvas the CPU keeps is uploaded again on every frame, and held the
 * Lit Shelf to a third of its speed.
 */
export function layer(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void, res = 0.62): HTMLCanvasElement {
  const known = layers.get(key);
  if (known) {
    layers.delete(key);
    layers.set(key, known);
    return known;
  }
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * res);
  cv.height = Math.ceil(h * res);
  const c = cv.getContext("2d", { willReadFrequently: true });
  if (c) {
    c.scale(cv.width / w, cv.height / h);
    paint(c, w, h);
  }
  return keep(key, cv);
}

/** Textures begun and not finished: the canvas each is on, and the next of its parts. */
const begun = new Map<string, { readonly cv: HTMLCanvasElement; next: number }>();
/**
 * `layer` for a picture that takes too long to paint in one go. Its parts go onto one canvas in order, each
 * painting on where the last left off. Drawn from, it is whole; `step` paints only the next part, so
 * `prepareOne` can spread the work over the frames.
 */
export function partsLayer(key: string, w: number, h: number, res: number, parts: ReadonlyArray<(c: CanvasRenderingContext2D) => void>, step = false): HTMLCanvasElement {
  if (layers.has(key)) return layer(key, w, h, () => undefined, res);
  let it = begun.get(key);
  if (!it) {
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(w * res);
    cv.height = Math.ceil(h * res);
    cv.getContext("2d", { willReadFrequently: true })?.scale(cv.width / w, cv.height / h);
    begun.set(key, (it = { cv, next: 0 }));
  }
  const c = it.cv.getContext("2d");
  if (c) {
    do parts[it.next]!(c);
    while (++it.next < parts.length && !step);
    if (it.next < parts.length) {
      // a canvas saves its strokes up until something reads it: read, so that this part is paid for now and not by the last
      c.getImageData(0, 0, 1, 1);
      painted++;
      return it.cv;
    }
  }
  begun.delete(key);
  return keep(key, it.cv);
}

const posed = new WeakMap<HTMLCanvasElement, number>();
/**
 * A texture of `n` poses, for something that moves in a way drawing can't follow. `paint` draws one of them.
 * Drawn from, it is whole; `step` paints only the next pose, so `prepareOne` can spread the work over the frames.
 */
export function posesLayer(key: string, w: number, h: number, res: number, n: number, paint: (c: CanvasRenderingContext2D, i: number) => void, step = false): HTMLCanvasElement {
  const im = layer(key, w, h, () => undefined, res);
  const c = im.getContext("2d");
  let i = posed.get(im) ?? 0;
  if (c && i < n) {
    c.save();
    c.scale(im.width / w, im.height / h);
    do paint(c, i++);
    while (!step && i < n);
    c.restore();
    posed.set(im, i);
    painted++;
    latest = im;
  }
  return im;
}

/**
 * For a film's `prepare` (the maker's warm-up, in idle time): makes the first of these textures
 * that isn't made yet, and says whether it made one. List them leaf first, a texture after the
 * ones it is painted from, so each call paints one; a full pass that paints none means all are made.
 */
export function prepareOne(makers: ReadonlyArray<() => unknown>): boolean {
  for (const make of makers) {
    const before = painted;
    make();
    if (painted > before) return true;
  }
  return false;
}

/** A whisper of seeded grain over a cached surface. */
export function grain(c: CanvasRenderingContext2D, amount: number, seed = 7) {
  try {
    const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
    const d = img.data;
    const r = mulberry32(seed);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const k = (r() - 0.5) * amount;
      d[i] = d[i]! + k;
      d[i + 1] = d[i + 1]! + k;
      d[i + 2] = d[i + 2]! + k;
    }
    c.putImageData(img, 0, 0);
  } catch {
    // an oversized canvas just goes without grain
  }
}

/** The canvas's edges in frame units, with the frame's own when the renderer gave none. */
export const edges = (env: RoomEnv) => ({ left: env.left, right: env.right, top: env.top ?? -400, bottom: env.bottom ?? H + 400 });

/** A film's own background: a vertical gradient over the frame, run on to every edge of the canvas. */
export function backdrop(env: RoomEnv, stops: Stops) {
  const { c } = env;
  const e = edges(env);
  c.fillStyle = vGrad(c, 0, H, stops);
  c.fillRect(e.left, e.top, e.right - e.left, e.bottom - e.top);
}

/** The night: its gradient to every edge of the canvas, and its stars twinkling down to `to`. */
export function night(env: RoomEnv, top: Colour, bottom: Colour, share = 0.4, to = 700) {
  const { c } = env;
  backdrop(env, [
    [0, css(top)],
    [1, css(bottom)],
  ]);
  const r = mulberry32(2027);
  const n = Math.round(220 * share);
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const y = r() * to;
    const s = 0.6 + r() * 1.9;
    const ph = r() * TAU;
    const sp = 0.6 + r() * 1.6;
    const tw = 0.45 + 0.55 * Math.sin(env.t * sp + ph);
    c.fillStyle = rgba("#fff4dc", (0.18 + 0.5 * r()) * tw * (1 - y / (to * 1.15)));
    c.fillRect(x, y, s, s);
  }
  // A wide or tall screen sees past the frame's sides and top: the same night there, a tile at a
  // time, each seeded by its place so its stars hold still while the canvas resizes.
  const e = edges(env);
  for (let k = -Math.ceil(-e.left / W); k <= Math.ceil((e.right - W) / W); k++) {
    for (let j = -Math.ceil(-e.top / to); j <= 0; j++) {
      if (k !== 0 || j !== 0) starTile(c, env.t, k, j, n, to, e);
    }
  }
}

/** The stars of one tile of the night beyond the frame, W wide and `to` tall, k tiles across and j down. */
function starTile(c: CanvasRenderingContext2D, t: number, k: number, j: number, n: number, to: number, e: ReturnType<typeof edges>) {
  const r = mulberry32(2027 + 97 * k + 7919 * j);
  for (let i = 0; i < n; i++) {
    const x = (k + r()) * W;
    const y = (j + r()) * to;
    const s = 0.6 + r() * 1.9;
    const ph = r() * TAU;
    const sp = 0.6 + r() * 1.6;
    const a = 0.18 + 0.5 * r();
    if (x < e.left || x > e.right || y < e.top) continue;
    const tw = 0.45 + 0.55 * Math.sin(t * sp + ph);
    c.fillStyle = rgba("#fff4dc", a * tw * Math.min(1, 1 - y / (to * 1.15)));
    c.fillRect(x, y, s, s);
  }
}

/** Gold dust drifting up through a box [x0, x1, y0, y1], for the lit rooms after midnight. */
export function motes(c: CanvasRenderingContext2D, col: Colour, t: number, box: readonly [number, number, number, number], n: number, a: number, seed = 5) {
  const r = mulberry32(seed);
  const [bx0, bx1, by0, by1] = box;
  for (let i = 0; i < n; i++) {
    const x0 = lerp(bx0, bx1, r());
    const sp = 14 + r() * 26;
    const ph = r() * 40;
    const sz = 1.4 + r() * 2.4;
    const y = by1 - ((t * sp + ph * 20) % (by1 - by0));
    const x = x0 + Math.sin(t * 0.7 + ph) * 14;
    const fade = Math.sin(((by1 - y) / (by1 - by0)) * Math.PI);
    c.fillStyle = rgba(col, a * fade * (0.5 + 0.5 * r()));
    c.beginPath();
    c.arc(x, y, sz, 0, TAU);
    c.fill();
  }
}

// ——— The year ———

export interface YearStyle {
  alpha?: number;
  color?: Colour;
  /** A shadow of light round the letters, its colour, strength and reach (frame units). */
  glow?: Colour;
  glowA?: number;
  glowR?: number;
  /** Canvas pixels per frame unit, for the glow (shadows don't follow the transform). */
  s?: number;
  weight?: number | string;
  font?: string;
  /** A fill of its own (a gradient or a pattern) in place of `color`. */
  paint?: string | CanvasGradient | CanvasPattern;
  /** The 7's colour, when it arrives in another. */
  newColor?: Colour;
}

/** Draws "2026", the 6 rolling to a 7 at midnight, centred on x with its baseline at y. */
export function drawYear(c: CanvasRenderingContext2D, ft: number, x: number, y: number, size: number, o: YearStyle = {}) {
  const a = o.alpha == null ? 1 : o.alpha;
  if (a <= 0) return null;
  const roll = E.inOut(seg(ft, T.roll[0], T.roll[1]));
  c.save();
  c.globalAlpha = a;
  c.font = `${o.weight ?? 700} ${size}px ${o.font ?? FONT_DISPLAY}`;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  const head = "202";
  const hw = c.measureText(head).width;
  const dw = Math.max(c.measureText("6").width, c.measureText("7").width);
  const x0 = x - (hw + dw) / 2;
  const col = o.color ?? "#fff4dc";
  if (o.glow) {
    c.shadowColor = rgba(o.glow, o.glowA == null ? 0.55 : o.glowA);
    c.shadowBlur = (o.glowR ?? 30) * (o.s ?? 1);
  }
  c.fillStyle = typeof col === "string" ? col : css(col);
  if (o.paint) c.fillStyle = o.paint;
  c.fillText(head, x0, y);
  c.save();
  c.beginPath();
  c.rect(x0 + hw - 6, y - size * 0.98, dw + 40, size * 1.22);
  c.clip();
  const dy = size * 0.95;
  if (roll < 1) {
    c.globalAlpha = a * (1 - roll);
    c.fillText("6", x0 + hw, y - roll * dy);
  }
  if (roll > 0) {
    c.globalAlpha = a * roll;
    if (o.newColor) c.fillStyle = typeof o.newColor === "string" ? o.newColor : css(o.newColor);
    c.fillText("7", x0 + hw, y + (1 - roll) * dy);
  }
  c.restore();
  c.restore();
  return { left: x0, right: x0 + hw + dw, digitX: x0 + hw, digitW: dw };
}
