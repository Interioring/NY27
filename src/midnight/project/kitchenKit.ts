/**
 * What the Modular Kitchen is drawn with. The room is one flat wall seen square on: a point
 * (x, y, z) in metres is placed on the frame by `sx` / `sy`. Here are the kitchen's measures, the
 * light before midnight and after, and the finishes: lacquer, oak, glazed tiles, brass. Nothing
 * here knows the time. A surface is painted as it is in even light, then `relight` multiplies it by
 * the light that falls on it; all of it goes into cached textures (./kitchen.ts), never a live frame.
 */
import { FONT_DISPLAY, additive, css, hGrad, mix, mulberry32, noShadow, poly, pool, rgba, rr, shadow, vGrad, type Colour, type Pt } from "./kit.ts";

export type C = CanvasRenderingContext2D;
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// ——— The camera, and the kitchen's measures in metres ———

export const VX = 540;
export const VY = 440;
/** The eye's height, and the wall's distance. */
export const EY = 1.591;
export const F = 1272;
export const WALL = 4;
export const sx = (x: number, z = WALL) => VX + (x * F) / z;
export const sy = (y: number, z = WALL) => VY - ((y - EY) * F) / z;
export const P = (x: number, y: number, z: number): Pt => [sx(x, z), sy(y, z)];

/** The front of the base and tall units, of the wall units, and of the worktop. */
export const ZB = 3.4;
export const ZW = 3.64;
export const ZT = 3.375;
/** The kickboard, set back under the fronts. */
export const ZK = 3.46;
/** A 600 unit is .56 of the drawing's metres; the units stand on this grid, from the tall one leftwards. */
export const MOD = 0.56;
export const X0 = -1.522;
export const col = (i: number) => X0 + i * MOD;
export const TALL0 = col(4);
export const TALL1 = TALL0 + MOD;
export const LEG = 0.1;
export const BASE = 0.86;
export const TOP = 0.915;
export const W0 = 1.868;
export const W1 = 2.55;
export const CEIL = 2.72;
export const OVEN0 = 0.7;
export const OVEN1 = 1.34;

// ——— The splashback: slim stacked tiles, and the four panels in it that turn ———

export const TW = 16.4;
export const TH = 67;
/** One digit's panel: ten tiles wide, four high. */
export const PANEL = { x: 72, y: 371, w: TW * 10, h: TH * 4 } as const;
/** Where the tiles end against the tall unit, and the quartz upstand they stand on. */
export const TILE_END = sx(TALL0);
export const UPSTAND = 639;

// ——— Colours ———

export const RED = "#b5533e";
export const OAK = "#c4935f";
export const STONE = "#f2ece5";
export const GAP = "#1d0b08";
export const BRASS = "#d9a552";
/** A colour in shade (k under 1) or caught by the light (over 1). */
export const tone = (c: Colour, k: number) => (k <= 1 ? css(mix(c, "#170a0c", 1 - k)) : css(mix(c, "#fff1dc", Math.min(1, k - 1))));

export function shape(c: C, pts: ReadonlyArray<Pt>, fill: string | CanvasGradient) {
  c.beginPath();
  poly(c, pts, true);
  c.fillStyle = fill;
  c.fill();
}
export function box(c: C, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();
  rr(c, x, y, Math.max(0, w), Math.max(0, h), r);
  c.fillStyle = fill;
  c.fill();
}
export function clipTo(c: C, x: number, y: number, w: number, h: number, paint: () => void) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  paint();
  c.restore();
}

// ——— Light ———

export interface Light {
  ambient: Colour;
  pools: ReadonlyArray<readonly [x: number, y: number, rx: number, ry: number, colour: Colour, a: number]>;
  /** The street's light through a window behind us: a slanted patch on the wall. */
  window?: number;
}
export const DUSK: Light = {
  ambient: [104, 92, 124],
  pools: [
    [400, 500, 600, 360, "#ffc48c", 0.5],
    [420, 860, 760, 330, "#e0a08a", 0.28],
    [900, 640, 330, 420, "#8f8fd0", 0.16],
    [540, 1060, 700, 130, "#9a92c4", 0.22],
  ],
  window: 0.3,
};
export const LIT: Light = {
  ambient: [148, 112, 104],
  pools: [
    [400, 490, 680, 320, "#ffdcb8", 0.86],
    [400, 700, 620, 150, "#ffd9a4", 0.5],
    [470, 860, 800, 320, "#ffb884", 0.56],
    [400, 220, 680, 250, "#ffc48c", 0.4],
    [540, 70, 900, 120, "#ffbe90", 0.34],
    [913, 660, 260, 330, "#ff9f5c", 0.34],
    [930, 300, 260, 330, "#ffb482", 0.24],
    [480, 1050, 700, 110, "#ffc68a", 0.4],
  ],
};

/** The last light map painted: the bands of one room share it. */
let last: { readonly light: Light; readonly r: Rect; readonly m: HTMLCanvasElement } | null = null;
/** The light that falls on `r`, a part of the scene, painted small. */
function lightMap(light: Light, r: Rect): HTMLCanvasElement {
  if (last?.light === light && last.r === r) return last.m;
  const m = document.createElement("canvas");
  const k = 0.25;
  m.width = Math.max(1, Math.ceil(r.w * k));
  m.height = Math.max(1, Math.ceil(r.h * k));
  // kept off the GPU like the texture it is laid on: fetching it back would cost more than painting it
  const q = m.getContext("2d", { willReadFrequently: true });
  if (!q) return m;
  q.scale(m.width / r.w, m.height / r.h);
  q.translate(-r.x, -r.y);
  q.fillStyle = css(light.ambient);
  q.fillRect(r.x, r.y, r.w, r.h);
  q.globalCompositeOperation = "lighter";
  for (const [x, y, rx, ry, colour, a] of light.pools) pool(q, x, y, rx, ry, colour, a);
  if (light.window) {
    // two panes, their edges softened by drawing them again a little larger and fainter
    for (let i = 0; i < 7; i++) {
      const g = (i - 3) * 5;
      q.fillStyle = rgba("#a9b6ee", light.window / 7);
      for (const x of [92, 330]) {
        q.beginPath();
        poly(q, [
          [x - g + 210, 120 - g],
          [x + g + 420, 120 - g],
          [x + g + 210, 900 + g],
          [x - g, 900 + g],
        ], true);
        q.fill();
      }
    }
  }
  last = { light, r, m };
  return m;
}

/** Multiplies what is painted by the light that falls on it. `r` is the part of the scene to light; `band` lights only that share of the canvas, from and to, down it. */
export function relight(c: C, light: Light, r: Rect, band?: readonly [number, number]) {
  const m = lightMap(light, r);
  c.save();
  if (band) {
    // cut on whole pixels, so that no seam shows
    const [y0, y1] = band.map((k) => Math.round(k * c.canvas.height)) as [number, number];
    const at = c.getTransform();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(0, y0, c.canvas.width, y1 - y0);
    c.clip();
    c.setTransform(at);
  }
  c.globalCompositeOperation = "multiply";
  c.imageSmoothingQuality = "high";
  c.drawImage(m, r.x, r.y, r.w, r.h);
  c.restore();
}

// ——— Finishes ———

/** A lacquered front in its opening: a shadow gap round it, a sheen that runs on from one front to the next, lit edges. */
export function lacquer(c: C, x: number, y: number, w: number, h: number, seed: number, colour: Colour = RED) {
  const r = mulberry32(seed);
  const k = 0.97 + r() * 0.07;
  const [a, b, d, e] = [x + 1.6, y + 1.2, w - 3.2, h - 2.6];
  c.fillStyle = GAP;
  c.fillRect(x, y, w, h);
  c.fillStyle = vGrad(c, b, b + e, [
    [0, tone(colour, 1.05 * k)],
    [0.5, tone(colour, 0.98 * k)],
    [1, tone(colour, 0.84 * k)],
  ]);
  c.fillRect(a, b, d, e);
  clipTo(c, a, b, d, e, () => {
    // each front hangs a hair out of true, so the reflections step a little at every joint
    const o = (r() - 0.5) * 46;
    for (const [x0, wide, al] of [[40, 210, 0.3], [292, 74, 0.18], [505, 260, 0.26], [820, 190, 0.3]] as const) {
      const g = c.createLinearGradient(x0 + o, 720, x0 + o + wide, 720 + wide * 0.34);
      g.addColorStop(0, "rgba(255,232,214,0)");
      g.addColorStop(0.45, `rgba(255,232,214,${al})`);
      g.addColorStop(0.62, `rgba(255,232,214,${al * 0.65})`);
      g.addColorStop(1, "rgba(255,232,214,0)");
      c.fillStyle = g;
      c.fillRect(a, b, d, e);
    }
  });
  c.fillStyle = "rgba(255,226,204,.62)";
  c.fillRect(a, b, d, 1.7);
  c.fillStyle = "rgba(255,226,204,.26)";
  c.fillRect(a, b, 1.4, e);
  c.fillStyle = "rgba(30,6,4,.42)";
  c.fillRect(a, b + e - 2, d, 2);
  c.fillRect(a + d - 1.4, b, 1.4, e);
}

/** The finger channel above a handleless front: dark, with the light catching its lip. */
export function channel(c: C, x: number, y: number, w: number, h = 11) {
  c.fillStyle = vGrad(c, y, y + h, [
    [0, "#140706"],
    [0.7, "#3a1a14"],
    [1, "#5c2f22"],
  ]);
  c.fillRect(x + 1.6, y, w - 3.2, h);
  c.fillStyle = "rgba(236,170,110,.45)";
  c.fillRect(x + 1.6, y + h - 1.5, w - 3.2, 1.5);
}

/** An oak door, its grain upright: fine lines, and a crown-cut figure up the middle. */
export function oak(c: C, x: number, y: number, w: number, h: number, seed: number, colour: Colour = OAK) {
  const r = mulberry32(seed);
  clipTo(c, x, y, w, h, () => {
    c.fillStyle = hGrad(c, x, x + w, [
      [0, tone(colour, 0.93)],
      [0.4, tone(colour, 1.07)],
      [1, tone(colour, 0.9)],
    ]);
    c.fillRect(x, y, w, h);
    const mid = x + w * (0.36 + r() * 0.28);
    for (let i = 0; i < w / 2.1; i++) {
      const px = x + r() * w;
      const pull = (px - mid) * 0.13;
      c.strokeStyle = r() < 0.62 ? rgba("#4c260e", 0.07 + r() * 0.2) : rgba("#ffe4b8", 0.06 + r() * 0.14);
      c.lineWidth = 0.5 + r() * r() * 2.6;
      c.beginPath();
      c.moveTo(px + pull, y - 4);
      c.bezierCurveTo(px - pull, y + h * 0.34, px + pull * 1.3, y + h * 0.66, px - pull * 0.4, y + h + 4);
      c.stroke();
    }
    const foot = y + h * (0.85 + r() * 0.4);
    for (let i = 0; i < 6; i++) {
      const [hw, up] = [4 + i * w * 0.055, h * (0.34 + i * 0.15)];
      c.strokeStyle = rgba("#5a2f12", 0.24 - i * 0.025);
      c.lineWidth = 1.5 - i * 0.12;
      c.beginPath();
      c.moveTo(mid - hw, foot + 30);
      c.quadraticCurveTo(mid - hw * 0.7, foot - up, mid + 1, foot - up - 12);
      c.quadraticCurveTo(mid + hw * 0.75, foot - up, mid + hw, foot + 30);
      c.stroke();
    }
    // satin varnish
    c.fillStyle = hGrad(c, x, x + w, [
      [0, "rgba(255,244,220,0)"],
      [0.3, "rgba(255,244,220,.16)"],
      [0.5, "rgba(255,244,220,.03)"],
      [1, "rgba(255,244,220,0)"],
    ]);
    c.fillRect(x, y, w, h);
  });
  c.fillStyle = "rgba(255,238,206,.55)";
  c.fillRect(x, y, w, 1.5);
  c.fillRect(x, y, 1.2, h);
  c.fillStyle = "rgba(44,18,6,.5)";
  c.fillRect(x, y + h - 2, w, 2);
  c.fillRect(x + w - 1.3, y, 1.3, h);
}

/** The slim stacked tiles between two edges: each its own shade, its own tilt, its own shine. */
export function tiles(c: C, x0: number, x1: number, y0: number, y1: number) {
  clipTo(c, x0, y0, x1 - x0, y1 - y0, () => {
    c.fillStyle = "#bf9a8a";
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let i = Math.floor((x0 - PANEL.x) / TW); PANEL.x + i * TW < x1; i++) {
      for (let j = Math.floor((y0 - PANEL.y) / TH); PANEL.y + j * TH < y1; j++) {
        const r = mulberry32((i + 500) * 131 + (j + 40) * 7919);
        const [x, y, w, h] = [PANEL.x + i * TW + 0.9, PANEL.y + j * TH + 0.9, TW - 1.8, TH - 1.8];
        const base = mix("#f6e9df", "#dcb2a0", Math.pow(r(), 1.25) * 0.86);
        c.fillStyle = css(base);
        c.fillRect(x, y, w, h);
        // glaze pooled towards the foot, and the shine of a tile set a hair out of flat
        c.fillStyle = rgba("#8c4a3a", 0.05 + r() * 0.1);
        c.fillRect(x, y + h * 0.62, w, h * 0.38);
        const shine = r();
        if (shine > 0.45) {
          const [sy0, sh] = [y + 5 + r() * h * 0.5, h * (0.16 + r() * 0.3)];
          c.fillStyle = rgba("#ffffff", (shine - 0.4) * 0.62);
          c.fillRect(x + 2, sy0, 2.6 + r() * 3, sh);
        }
        c.fillStyle = "rgba(255,255,255,.5)";
        c.fillRect(x, y, w, 1.4);
        c.fillRect(x, y, 1, h);
        c.fillStyle = "rgba(94,44,34,.28)";
        c.fillRect(x, y + h - 1.4, w, 1.4);
        c.fillRect(x + w - 1, y, 1, h);
      }
    }
  });
}

/** A raised brass numeral on its panel: its shadow on the tiles, the metal's thickness, then its brushed face. */
export function numeral(c: C, d: string, x: number, y: number, s: number, lit: boolean) {
  c.save();
  c.font = `700 262px ${FONT_DISPLAY}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  shadow(c, lit ? "rgba(74,24,8,.85)" : "rgba(20,8,20,.6)", lit ? 14 : 15, lit ? 3 : 9, lit ? 16 : 11, s);
  c.fillStyle = "#4a270d";
  c.fillText(d, x + 3, y + 6);
  noShadow(c);
  for (let i = 9; i > 0; i--) {
    c.fillStyle = css(mix(lit ? "#7d4714" : "#8d5c26", "#3b1d08", i / 9));
    c.fillText(d, x + i * 0.42, y + i * 0.85);
  }
  c.fillStyle = "#fff3cf";
  c.fillText(d, x - 0.9, y - 1.3);
  c.fillStyle = vGrad(c, y - 188, y + 4, lit
    ? [
        [0, "#ffdf94"],
        [0.14, "#eeb352"],
        [0.4, "#c9832c"],
        [0.53, "#eab25c"],
        [0.7, "#a9661f"],
        [1, "#78420f"],
      ]
    : [
        [0, "#f9e0ab"],
        [0.3, "#dba958"],
        [0.5, "#eec581"],
        [0.7, "#b47c37"],
        [1, "#8a5722"],
      ]);
  c.fillText(d, x, y);
  c.restore();
}

/** The strip's light down the tiles (added to them): near white under it, then warmer as it falls, a little brighter under each length. */
export function stripWash(c: C, x0: number, x1: number) {
  c.fillStyle = vGrad(c, 346, 600, [
    [0, rgba("#ffe8cc", 0.74)],
    [0.06, rgba("#ffdeb8", 0.52)],
    [0.15, rgba("#ffc48e", 0.32)],
    [0.45, rgba("#ffa666", 0.12)],
    [1, rgba("#ff9c50", 0)],
  ]);
  c.fillRect(x0, 346, x1 - x0, 254);
  clipTo(c, x0, 346, x1 - x0, 300, () => {
    for (let i = -3; i < 4; i++) pool(c, sx(col(i) + MOD / 2), 356, 112, 140, "#ffc498", 0.13);
  });
}

/** The strip light's line under the wall units, from `x0` to the tall unit. */
export function strip(c: C, x0: number, a: number, x1 = TALL0) {
  if (sx(x1) <= sx(x0)) return;
  const y = sy(W0, ZW + 0.07);
  additive(c, () => {
    c.fillStyle = vGrad(c, y - 9, y + 13, [[0, rgba("#ffc878", 0)], [0.42, rgba("#ffdcb0", 0.62 * a)], [1, rgba("#ffc878", 0)]]);
    c.fillRect(sx(x0, ZW), y - 9, sx(x1, ZW) - sx(x0, ZW), 22);
  });
  c.fillStyle = rgba("#fff6dc", a);
  c.fillRect(sx(x0, ZW), y - 1.6, sx(x1, ZW) - sx(x0, ZW), 4.4);
}
/** The strip's height on the frame. */
export const STRIP_Y = sy(W0, ZW + 0.07);
