/**
 * Handover Day's sign: a studio's logo on the walnut wall, in the place of the year and lit from
 * behind as the brass figures were. The plate is shaped to the logo (../plate.ts): satin, in the
 * logo's own ground, with a thin brass edge. It comes to the wall from a little in front of it, its
 * shadow drawing in under it, and once it is home its light comes up behind it.
 *
 * The light is worked out on the walnut itself, not laid over it as a blur: the wall's picture is
 * taken back to light with the room's own tone curve, the plate's shadow is taken away and the
 * light behind the plate added flute by flute, brighter on the side of each that faces the plate.
 * That and the shadows are textures painted once for a plate's shape; a frame costs a few pictures
 * and strokes. `signTextures` lists them, for the film to paint ahead (`prepareOne`).
 */
import { PILL_FROM, plateFor, type Plate } from "../plate.ts";
import { fillPlate, isDark, rimPlate } from "../rooms/kit.ts";
import { PLATES } from "./handoverPlates.ts";
import type { Picture } from "./pictures.ts";
import { E, clamp01, drawArt, ground, layer, lerp, noShadow, pool, posesLayer, rgba, seg, shadow, vGrad, type LogoArt, type RoomEnv } from "./kit.ts";

type C = CanvasRenderingContext2D;

/** It comes to the wall, its light comes up behind it, and one gleam crosses it as it lands. */
const COME = [6.75, 7.45] as const;
const LIGHT = [7.3, 8] as const;
const GLEAM = [7.12, 7.86] as const;
/** The point the camera looks at: what comes towards the eye grows away from it. */
const EYE = { x: 540, y: 517 };
/** The three spots over the wall. */
const SPOTS = [311, 535, 759] as const;
/** The walnut's sides, and the back of the sofa that stands in front of its foot. */
const WOOD = { l: 197, r: 871, foot: 611 };
/** How far the light reaches past the plate. */
const REACH = 124;

const smooth = (k: number) => k * k * (3 - 2 * k);

// ——— The plate ———

interface Sign {
  /** The plate, with the logo's whole box on it. */
  readonly pl: Plate;
  /** Its centre on the wall. */
  readonly x: number;
  readonly y: number;
  /** For the textures: one set for each shape. */
  readonly key: string;
}

/** The points at a logo's edge, in shares of its box (0.5 is the box's edge); the box's own corners when its outline wasn't read, which leaves a plain oval. */
function edgeOf(art: LogoArt): ReadonlyArray<readonly [number, number]> {
  const read = art.outline.some(([x, y]) => Math.abs(Math.sqrt(x * x + y * y) - 0.42) > 0.002);
  return read ? art.outline : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
}

const signs = new WeakMap<LogoArt, Sign>();
/**
 * The plate for a logo, as large as the wall between the spots' pools and the sofa allows, and the logo as
 * large on it as its own shape (not its box) allows: a long wordmark gets a slim plate, a round mark fills a medallion.
 */
function signOf(art: LogoArt): Sign {
  const known = signs.get(art);
  if (known) return known;
  const edge = edgeOf(art);
  const xs = edge.map((p) => p[0]);
  const ys = edge.map((p) => p[1]);
  const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  /** The logo's own width over its height, less the clear edge round it. */
  const a = ((r - l) * art.crop.w) / Math.max(1, (b - t) * art.crop.h);
  let pl: Plate;
  /** The box's height, and where its middle lies below the plate's. */
  let size: number;
  let y: number;
  if (a >= PILL_FROM) {
    const hh = Math.max(60, Math.min(112, 536 / (a + 1)));
    /** The room left at either end. */
    const end = Math.max(46, 0.56 * hh);
    const tall = Math.min(1.2 * hh, (2 * (300 - end)) / a);
    pl = { shape: "pill", hw: Math.max(1.5 * hh, (tall * a) / 2 + end), hh, logo: { x: 0, y: 0, w: 0, h: 0 }, unit: hh / 0.66 };
    size = tall / (b - t);
    y = (-(t + b) / 2) * size;
  } else {
    pl = plateFor(a, 1, { size: a <= 0.75 ? 126 : 138, w: 138, h: 138 });
    const wide = art.crop.w / Math.max(1, art.crop.h);
    const clear = pl.hw * (pl.shape === "arch" ? 0.21 : 0.2);
    /** How close the logo comes to the plate's edge at this size and place, at worst. */
    const worst = (h: number, dy: number) => edge.reduce((most, [px, py]) => Math.max(most, beyond(pl, (px - (l + r) / 2) * wide * h, py * h + dy)), -Infinity);
    /** The place on the plate that leaves this size the most room. */
    const best = (h: number) => {
      let [lo, hi] = [-pl.hh, pl.hh];
      for (let i = 0; i < 16; i++) {
        const [m, n] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3];
        if (worst(h, m) < worst(h, n)) hi = n;
        else lo = m;
      }
      return (lo + hi) / 2;
    };
    let [lo, hi] = [0, 4 * pl.hh];
    for (let i = 0; i < 16; i++) {
      const h = (lo + hi) / 2;
      if (worst(h, best(h)) <= -clear) lo = h;
      else hi = h;
    }
    size = lo;
    y = best(lo);
  }
  const w = (size * art.crop.w) / Math.max(1, art.crop.h);
  pl.logo = { x: (-(l + r) / 2) * w, y, w, h: size };
  const it: Sign = { pl, x: 536, y: pl.shape === "pill" ? 470 : 456, key: `${pl.shape}-${Math.round(pl.hw)}-${Math.round(pl.hh)}` };
  signs.set(art, it);
  return it;
}

/** Which way the point `beyond` was last asked about lies from the plate: 1 is straight to its right, −1 to its left. */
let side = 0;
/** How far outside the plate's outline a point is (negative inside it), from the plate's centre. */
function beyond(pl: Plate, x: number, y: number): number {
  const { shape, hw, hh } = pl;
  let dx = x;
  let dy = y;
  let r = hw;
  if (shape === "pill") {
    const flat = hw - hh;
    dx = x > flat ? x - flat : x < -flat ? x + flat : 0;
    r = hh;
  } else if (shape === "arch") {
    dy = y - hw + hh;
    if (dy > 0) {
      r = hw * 0.14;
      const qx = Math.abs(x) - hw + r;
      const qy = y - hh + r;
      const inside = Math.max(qx, qy);
      if (inside <= 0) {
        side = 0;
        return inside - r;
      }
      dx = qx > 0 ? (x < 0 ? -qx : qx) : 0;
      dy = Math.max(0, qy);
    }
  }
  const far = Math.sqrt(dx * dx + dy * dy);
  side = far > 0 ? dx / far : 0;
  return far - r;
}

// ——— The room's light and the plate's shadow ———

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The part of the wall the sign's light and shadow reach. */
function areaOf({ pl, x, y }: Sign): Box {
  const l = Math.max(WOOD.l - 1, Math.floor(x - pl.hw - REACH));
  const t = Math.floor(y - pl.hh - REACH);
  return { x: l, y: t, w: Math.min(WOOD.r + 1, Math.ceil(x + pl.hw + REACH)) - l, h: WOOD.foot + 16 - t };
}

/** A light the plate can stand in the way of: where it is (metres, from the room's scene), how far along the way from the wall to it the plate stands, how soft the shadow is, and its share of the light on the wood. */
interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly u: number;
  readonly soft: number;
  readonly share: number;
}
const LAMPS: readonly Lamp[] = [
  // the wash from the ceiling, dusk at the window, the hall
  ...[-1, -0.5, 0, 0.5, 1].map((x) => ({ x, y: 2.614, u: 0.12, soft: 9, share: 0.046 })),
  { x: -1.62, y: 1.3, u: 0.143, soft: 12, share: 0.07 },
  { x: -1.62, y: 1.3, u: 0.085, soft: 8, share: 0.07 },
  { x: -1.62, y: 1.3, u: 0.05, soft: 6, share: 0.07 },
  { x: 1.1, y: 2.15, u: 0.028, soft: 5, share: 0.13 },
];
/** The spots rake down so close to the wall that the plate's thickness counts: its back, its middle and its face. */
const RAKES = SPOTS.map((at) => ({ at, through: [0.51, 0.6, 0.68].map((u): Lamp => ({ x: (at - 540) / 248.7, y: 2.616, u, soft: 9, share: 0.2 })) }));
const FLOOR: Lamp = { x: -1.46, y: 1.44, u: 0.317, soft: 16, share: 0.1 };

/** How much of a lamp the plate hides from a point of the wall (in metres), once it is home. */
function blocked(it: Sign, X: number, Y: number, lamp: Lamp): number {
  const d = beyond(it.pl, 540 + 244 * (X + lamp.u * (lamp.x - X)) - it.x, 517 - 244 * (Y + lamp.u * (lamp.y - Y) - 1.2) - it.y);
  return clamp01(0.5 - d / (2 * lamp.soft));
}
/** How much of the room's light the plate keeps from a point of the wall. */
function hidden(it: Sign, x: number, y: number): number {
  const X = (x - 540) / 237.3;
  const Y = 1.2 - (y - 517) / 237.3;
  let gone = 0;
  for (let i = 0; i < LAMPS.length; i++) gone += LAMPS[i]!.share * blocked(it, X, Y, LAMPS[i]!);
  for (let i = 0; i < RAKES.length; i++) {
    const { at, through } = RAKES[i]!;
    const near = (x - at) / 165;
    if (near * near < 6) gone += 0.2 * Math.exp(-near * near) * Math.max(blocked(it, X, Y, through[0]!), blocked(it, X, Y, through[1]!), blocked(it, X, Y, through[2]!));
  }
  // the floor lamp lights the wall's left half
  if (x < 720) gone += FLOOR.share * Math.min(1, (720 - x) / 400) * blocked(it, X, Y, FLOOR);
  return Math.min(0.88, gone);
}

/** Beside the sofa the walnut goes on below the line of its back: there the sign's light and shadow die away before that line. */
const outer = (x: number) => clamp01((Math.abs(x - 528) - 284) / 10);
const down = (y: number) => smooth(seg(y, 520, WOOD.foot));

/** How dark the shadow over the wall is drawn, a cell for every `STEP` units. */
const STEP = 8;
let shade: { readonly key: string; readonly dark: Float32Array; readonly nx: number; readonly ny: number; readonly f: Box } | null = null;
function shadeOf(it: Sign) {
  if (shade?.key === it.key) return shade;
  const f = areaOf(it);
  const nx = Math.ceil(f.w / STEP);
  const ny = Math.ceil(f.h / STEP);
  const dark = new Float32Array(nx * ny);
  for (let i = 0; i < dark.length; i++) {
    const x = f.x + ((i % nx) + 0.5) * STEP;
    const y = f.y + (Math.floor(i / nx) + 0.5) * STEP;
    dark[i] = (1 - outer(x) * down(y)) * (1 - Math.pow(1 - hidden(it, x, y), 0.6));
  }
  return (shade = { key: it.key, dark, nx, ny, f });
}

/** A texture of shadow, a pixel for every `STEP` units: `dark` gives each one's strength. */
const shadowCv = (key: string, f: Box, dark: (i: number, x: number, y: number) => number) => {
  const nx = Math.ceil(f.w / STEP);
  return layer(key, nx * STEP, Math.ceil(f.h / STEP) * STEP, (c) => {
    const img = read(c);
    if (!img) return;
    const d = img.data;
    for (let i = 0; i < d.length >> 2; i++) {
      d[i * 4] = 14;
      d[i * 4 + 1] = 6;
      d[i * 4 + 2] = 4;
      d[i * 4 + 3] = 255 * dark(i, f.x + ((i % nx) + 0.5) * STEP, f.y + (Math.floor(i / nx) + 0.5) * STEP);
    }
    c.putImageData(img, 0, 0);
  }, 1 / STEP);
};
const read = (c: C) => {
  try {
    return c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  } catch {
    return null; // a canvas that can't be read back goes without
  }
};

/** The sign's shadow on the walnut once it is home. */
const homeShadow = (it: Sign) => shadowCv(`handover-sign-shade-${it.key}`, areaOf(it), (i) => shadeOf(it).dark[i] ?? 0);
/** The wide, soft one it throws while it is still in front of the wall. */
const softShadow = (it: Sign) => shadowCv(`handover-sign-soft-${it.key}`, areaOf(it), (_, x, y) => smooth(clamp01((46 - beyond(it.pl, x - it.x, y - it.y)) / 104)));
const layShadow = (c: C, cv: HTMLCanvasElement, f: Box, dx = 0, dy = 0) => c.drawImage(cv, f.x + dx, f.y + dy, cv.width * STEP, cv.height * STEP);

// ——— The light behind it, on the walnut ———

/** The room pictures' own tone curve: light to what is shown. */
const develop = (x: number) => {
  const t = Math.min(1, Math.pow((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 1 / 2.2));
  return t + 0.27 * (smooth(t) - t);
};
let tables: { back: Float32Array; on: Float32Array } | null = null;
/** The curve both ways: a shown level (0 to 255) back to its light, and light in 512ths to its level. */
function curves() {
  if (tables) return tables;
  const on = Float32Array.from({ length: 2048 }, (_, i) => 255 * develop(i / 512));
  const back = new Float32Array(256);
  for (let i = 0, x = 0; i < 256; i++) {
    while (x < 4 && 255 * develop(x) < i) x += 0.001;
    back[i] = x;
  }
  return (tables = { back, on });
}

/** How far the light stands off the wood behind the plate, in frame units. */
const DEPTH = 23;
/** Its strength on wood at the plate's edge that faces it (the room's own light there is about 0.1), and its colour once walnut has taken its share. */
const GLOW = 0.57;
const AMBER = { g: 0.352, b: 0.112 };

/** The same area on the wall picture's own pixels, so the light lies on the very wood it was worked out from. */
function litBox(it: Sign, k: number): Box {
  const at = PLATES.wall;
  const f = areaOf(it);
  const l = Math.floor((f.x - at.x) * k);
  const t = Math.floor((f.y - at.y) * k);
  return { x: at.x + l / k, y: at.y + t / k, w: (Math.ceil((f.x + f.w - at.x) * k) - l - 1e-4) / k, h: (Math.ceil((f.y + f.h - at.y) * k) - t - 1e-4) / k };
}

/** It is worked out a band of the wall at a time, so that no frame waits for the whole of it: what the bands still to come need. */
let work: { readonly key: string; readonly band: (c: C, i: number) => void } | null = null;
const BANDS = 8;

/** What the light behind the plate adds to the shaded walnut. `step`: only the next band of it. */
const litWood = (it: Sign, wall: Picture, step = false) => {
  const k = wall.width / PLATES.wall.w;
  const f = litBox(it, k);
  return posesLayer(`handover-sign-lit-${it.key}`, f.w, f.h, k, BANDS + 1, (c, i) => {
    if (!i || work?.key !== it.key) work = { key: it.key, band: lightOn(it, wall, f, c.canvas.width, c.canvas.height) };
    if (i > 0) work.band(c, i - 1);
    if (i === BANDS) work = null;
  }, step);
};

/** Reads that part of the wall, and gives what lights a band of it. */
function lightOn(it: Sign, wall: Picture, f: Box, width: number, height: number): (c: C, i: number) => void {
  const at = PLATES.wall;
  const cv = document.createElement("canvas");
  cv.width = width;
  cv.height = height;
  // the wood's brightness round about: a small copy drawn back large. What differs from it is the grain
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(f.w / 26));
  small.height = Math.max(1, Math.round(f.h / 26));
  const c = cv.getContext("2d", { willReadFrequently: true });
  const s = small.getContext("2d");
  if (!c || !s) return () => undefined;
  c.scale(width / f.w, height / f.h);
  c.drawImage(wall, at.x - f.x, at.y - f.y, at.w, at.h);
  const img = read(c);
  s.imageSmoothingQuality = "high";
  s.drawImage(cv, 0, 0, width, height, 0, 0, small.width, small.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(small, 0, 0, f.w, f.h);
  const round = read(c);
  return img && round ? glow(it, f, img, round.data, width, height) : () => undefined; // no light, rather than the wall twice
}

/** Turns the wall's pixels into what the sign's light adds to them, a band at a time. */
function glow(it: Sign, f: Box, img: ImageData, round: Uint8ClampedArray, width: number, height: number): (c: C, i: number) => void {
  const d = img.data;
  const { back, on } = curves();
  const { f: g, nx, ny, dark } = shadeOf(it);
  const { pl } = it;
  const count = d.length >> 2;
  const step = f.w / width;

  // by distance from the plate, whose back is a sheet of light: what reaches wood that faces it, wood turned towards it, and wood turned along its edge
  const far = (REACH + 1) * 4;
  const facing = new Float32Array(far);
  const towards = new Float32Array(far);
  const along = new Float32Array(far);
  for (let i = 0; i < far; i++) {
    const e = i / 4;
    const way = Math.sqrt(e * e + DEPTH * DEPTH);
    const fall = GLOW * smooth(clamp01((REACH - e) / 60));
    facing[i] = fall * (1 - e / way);
    towards[i] = (fall * DEPTH) / way;
    along[i] = (fall * Math.atan2(DEPTH, e)) / Math.PI;
  }
  // by column: the flutes are half-round bars 4.75 cm apart. How much of the wood faces out and how much to the side, and which way
  const out = new Float32Array(width);
  const turned = new Float32Array(width);
  const wood = new Float32Array(width);
  const end = new Float32Array(width);
  const cell = new Uint16Array(width);
  const part = new Float32Array(width);
  const bin = new Uint8Array(width);
  for (let i = 0; i < width; i++) {
    const x = f.x + (i + 0.5) * step;
    const m = ((x - 540) / 237.3 + 0.025) / 0.0475;
    const u = m - Math.floor(m) - 0.5;
    const n = Math.max(-1, Math.min(1, u * 2.21));
    const open = clamp01((0.5 - Math.abs(u)) / 0.06);
    out[i] = open * Math.sqrt(1 - n * n);
    turned[i] = open * n * (1 - 0.45 * Math.abs(n)); // the next flute hides some of the light from the steepest part
    wood[i] = clamp01(x - WOOD.l + 0.5) * clamp01(WOOD.r - x + 0.5);
    end[i] = outer(x);
    bin[i] = Math.min(23, Math.floor((u + 0.5) * 24));
    const at = Math.max(0, Math.min(nx - 1.001, (x - g.x) / STEP - 0.5));
    cell[i] = Math.floor(at);
    part[i] = at - Math.floor(at);
  }
  // how the room's own light falls across a flute, so that only the grain is left of the picture
  const sum = new Float32Array(24);
  const seen = new Float32Array(24);
  for (let p = 0; p < count; p += 5) {
    const b = bin[p % width]!;
    sum[b] = sum[b]! + back[d[p * 4]!]! / Math.max(0.01, back[round[p * 4]!]!);
    seen[b] = seen[b]! + 1;
  }
  const across = sum.map((v, b) => Math.max(0.2, v / Math.max(1, seen[b]!)));
  /** The light the shadow leaves, from how dark it is drawn. */
  const left = Float32Array.from({ length: 257 }, (_, i) => Math.pow(1 - i / 256, 1 / 0.6));

  return (c, i) => {
    const [first, last] = [Math.floor((height * i) / BANDS), Math.floor((height * (i + 1)) / BANDS)];
    for (let line = first; line < last && (line + 1) * width <= count; line++) {
      const y = f.y + (line + 0.5) * step;
      const low = down(y);
      // over the sofa's back only a little of the light spills, along its very edge
      const spill = y < WOOD.foot ? 1 : 0.1 * Math.exp(-(y - WOOD.foot) / 5);
      const lies = Math.max(0, Math.min(ny - 1.001, (y - g.y) / STEP - 0.5));
      const row = Math.floor(lies) * nx;
      const below = lies - Math.floor(lies);
      for (let col = 0; col < width; col++) {
        const p = (line * width + col) * 4;
        const e = wood[col]! > 0 ? beyond(pl, f.x + (col + 0.5) * step - it.x, y - it.y) : REACH;
        d[p + 3] = 255;
        // nothing out of reach, off the walnut, or well behind the plate
        if (e >= REACH || e < -6) {
          d[p] = 0;
          d[p + 1] = 0;
          d[p + 2] = 0;
          continue;
        }
        const at = e > 0 ? Math.round(e * 4) : 0;
        const t = turned[col]!;
        const near = t > 0 ? -side : side;
        const flank = near > 0 ? along[at]! + (towards[at]! - along[at]!) * near : along[at]! * (1 + near);
        const was = back[d[p]!]!;
        const grain = Math.max(0.45, Math.min(1.9, was / Math.max(0.01, back[round[p]!]! * across[bin[col]!]!)));
        const light = (out[col]! * facing[at]! + Math.abs(t) * flank) * grain * spill * (1 - end[col]! * low);
        // the shadow there, between its cells
        const n = row + cell[col]!;
        const q = part[col]!;
        const upper = dark[n]! + (dark[n + 1]! - dark[n]!) * q;
        const under = dark[n + nx]! + (dark[n + nx + 1]! - dark[n + nx]!) * q;
        const shaded = upper + (under - upper) * below;
        const keep = left[Math.round(shaded * 256)]!;
        d[p] = wood[col]! * (on[Math.min(2047, Math.round(512 * (was * keep + light)))]! - d[p]! * (1 - shaded));
        d[p + 1] = wood[col]! * (on[Math.min(2047, Math.round(512 * (back[d[p + 1]!]! * keep + light * AMBER.g)))]! - d[p + 1]! * (1 - shaded));
        d[p + 2] = wood[col]! * (on[Math.min(2047, Math.round(512 * (back[d[p + 2]!]! * keep + light * AMBER.b)))]! - d[p + 2]! * (1 - shaded));
      }
    }
    c.putImageData(img, 0, 0, 0, first, width, last - first);
  };
}

// ——— The plate itself ———

const keys = new WeakMap<LogoArt, number>();
let logos = 0;
const keyOf = (art: LogoArt) => {
  let key = keys.get(art);
  if (!key) keys.set(art, (key = ++logos));
  return key;
};

/** The shadow a logo of raised letters casts on the plate (one on a ground of its own is printed on it). */
const raisedCv = (art: LogoArt, { pl }: Sign) =>
  layer(`handover-sign-raised-${keyOf(art)}`, pl.logo.w + 16, pl.logo.h + 16, (c, w, h) => {
    shadow(c, "rgba(24,10,4,.6)", 2.2, 4000, 1.4, c.canvas.width / w);
    drawArt(c, art, w / 2 - 4000, h / 2, pl.logo.w, pl.logo.h);
    noShadow(c);
  }, 1);

/** The plate with the logo on it, centred on (0, 0) and lit by the room. `raised`: the logo's shadow, where there is a canvas to make one. */
function plateOn(c: C, art: LogoArt, it: Sign, raised: boolean) {
  const { pl } = it;
  const { hw, hh, logo } = pl;
  // the brass edge, from the outside in: its outer slope catches the spots along its top, then the flat, and the inner slope catches them along its foot
  rimPlate(c, pl, "#9a7034", 5, 1.4);
  rimPlate(c, pl, vGrad(c, -hh - 4, hh + 4, [[0, "#fff6d6"], [0.16, "#f3cf86"], [0.5, "#a97a3c"], [0.84, "#5f3b1a"], [1, "#46280f"]]), 1.3, 3.9);
  const flat = c.createLinearGradient(-hw, -hh * 0.9, hw * 0.7, hh);
  flat.addColorStop(0, "#d9c08e");
  flat.addColorStop(0.34, "#c99a50");
  flat.addColorStop(0.62, "#dcaa54");
  flat.addColorStop(1, "#8a5a26");
  rimPlate(c, pl, flat, 2.5, 2.2);
  rimPlate(c, pl, vGrad(c, -hh, hh, [[0, "#7d5428"], [0.3, "#94682f"], [0.7, "#c39550"], [1, "#ffe2a2"]]), 1.1, 0.55);
  fillPlate(c, pl, ground(c, art, logo.y, logo.h));
  c.save();
  c.clip();
  if (raised && !art.face) c.drawImage(raisedCv(art, it), logo.x - logo.w / 2 - 8, logo.y - logo.h / 2 - 8, logo.w + 16, logo.h + 16);
  drawArt(c, art, logo.x, logo.y, logo.w, logo.h);
  // the room's light on the satin: warm, falling off towards the foot
  c.globalCompositeOperation = "multiply";
  c.fillStyle = vGrad(c, -hh, hh, [[0, "#fffaf0"], [0.4, "#fdf1e0"], [1, "#e8d6bd"]]);
  c.fillRect(-hw, -hh, 2 * hw, 2 * hh);
  // the brass edge's shadow on it, under its upper side
  for (const [dy, wide, a] of [[0.7, 2, 0.2], [1.5, 4, 0.1], [2.6, 7, 0.06]] as const) {
    c.save();
    c.translate(0, dy);
    rimPlate(c, pl, rgba("#3a1a08", a), wide);
    c.restore();
  }
  c.globalCompositeOperation = "screen";
  // what the three spots leave on its upper part, and dusk on the window's side
  for (const x of SPOTS) pool(c, x - it.x, -hh - 4, 120, hh * 1.2, "#ffdcae", 0.2);
  const cool = c.createLinearGradient(-hw, -hh, -hw * 0.1, hh * 0.5);
  cool.addColorStop(0, "rgba(190,190,210,.075)");
  cool.addColorStop(1, "rgba(190,190,210,0)");
  c.fillStyle = cool;
  c.fillRect(-hw, -hh, 2 * hw, 2 * hh);
  c.restore();
}

/** The whole plate as one picture, for the first moments, when it is still coming into sight. */
const plateCv = (art: LogoArt, it: Sign) =>
  layer(`handover-sign-plate-${keyOf(art)}`, 2 * it.pl.hw + 16, 2 * it.pl.hh + 16, (c, w, h) => {
    c.translate(w / 2, h / 2);
    plateOn(c, art, it, true);
  }, 1.1);

/** One soft gleam over the satin, and a sharper one where it crosses the brass. */
function gleam(c: C, art: LogoArt, pl: Plate, x: number) {
  const sheen = (half: number, colour: string, peak: number) => {
    const s = c.createLinearGradient(x - half, -half * 0.36, x + half, half * 0.36);
    for (const [at, k] of [[0, 0], [0.3, 0.28], [0.5, 1], [0.7, 0.28], [1, 0]] as const) s.addColorStop(at, rgba(colour, peak * k));
    return s;
  };
  c.save();
  c.globalCompositeOperation = "lighter";
  rimPlate(c, pl, sheen(60, "#ffe6bc", 0.95), 3.6, 2.4);
  // more light on what is there, so dark letters stay dark on a bright plate; a dark plate shows the sheen itself
  c.globalCompositeOperation = "color-dodge";
  fillPlate(c, pl, sheen(130, "#80745f", 0.17));
  c.globalCompositeOperation = "screen";
  fillPlate(c, pl, sheen(130, "#ffe6bc", isDark(art.disc) ? 0.24 : 0.06));
  c.restore();
}

// ——— The sign ———

/** The sign's textures, for the film to paint before they are wanted, one a frame (`prepareOne`). */
export function signTextures(art: LogoArt, wall: Picture | undefined): Array<() => HTMLCanvasElement> {
  if (typeof document === "undefined") return [];
  const it = signOf(art);
  return [...(wall ? [() => softShadow(it), () => homeShadow(it), () => litWood(it, wall, true)] : []), ...(art.face ? [] : [() => raisedCv(art, it)]), () => plateCv(art, it)];
}

/** Draws the logo's sign from 6.75, over `wall` (the bare walnut), which its shadow and its own light fall on. Without that picture it is the plate alone. */
export function sign(env: RoomEnv, art: LogoArt, wall: Picture | undefined): void {
  const { c, ft, t } = env;
  const k = seg(ft, COME[0], COME[1]);
  if (k <= 0) return;
  const it = signOf(art);
  const { pl } = it;
  const textures = typeof document !== "undefined";
  const home = E.out(k);
  const off = 1 - home;
  const seen = E.sine(seg(ft, COME[0], COME[0] + 0.17));

  c.save();
  const base = c.globalAlpha;
  if (textures && wall) {
    // its shadow on the wall: wide and low while it is in front of it, close under it once it is home
    const f = areaOf(it);
    c.save();
    c.beginPath();
    c.rect(WOOD.l, f.y - 80, WOOD.r - WOOD.l, WOOD.foot - f.y + 80);
    c.clip();
    if (off > 0.004) {
      c.globalAlpha = base * seen * 0.62 * Math.pow(off, 0.45);
      layShadow(c, softShadow(it), f, 10 * off, 16 + 74 * off);
    }
    c.globalAlpha = base * home * home * home;
    layShadow(c, homeShadow(it), f);
    c.restore();
    // its light on the wood, which then barely breathes
    const on = E.inOut(seg(ft, LIGHT[0], LIGHT[1])) * (0.985 + 0.015 * Math.sin(t * 0.9));
    if (on > 0) {
      const g = litBox(it, wall.width / PLATES.wall.w);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = base * on;
      c.drawImage(litWood(it, wall), g.x, g.y, g.w, g.h);
      c.restore();
    }
  }

  // the plate, as far in front of the wall as is left of its way
  const q = 1 + 0.19 * off;
  c.translate(EYE.x + (it.x - EYE.x) * q, EYE.y + (it.y - EYE.y) * q);
  c.scale(q, q);
  c.globalAlpha = base * seen;
  if (seen < 1 && textures) c.drawImage(plateCv(art, it), -pl.hw - 8, -pl.hh - 8, 2 * pl.hw + 16, 2 * pl.hh + 16);
  else plateOn(c, art, it, textures);
  const g = E.sine(seg(ft, GLEAM[0], GLEAM[1]));
  if (g > 0 && g < 1) gleam(c, art, pl, lerp(-pl.hw - 150, pl.hw + 150, g));
  c.restore();
}
