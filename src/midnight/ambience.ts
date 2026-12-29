/**
 * The studio's backdrop (the user's request, 9 Dec 2026): behind /business the page's
 * night takes on the world of the film style being shown, so stepping through the
 * styles changes the whole page, not only the preview. Each of the rooms has its
 * own: a drawing grid, a stone arch, pendant globes, trowelled plaster, a brass
 * rosette, a courtyard's light, floating samples, candles, reeded glass and a flight
 * of steps; and the six project films (21 Dec 2026) pencil lines and markers, a plan
 * and its lights, fans of paint, an isometric grid, lit niches and a sweeping slider; and
 * Interioring's own three (23 Dec 2026) tapes and a laser's cross, runs of kitchen units and
 * a fluted walnut wall under its spots; and the four trend films (29 Dec 2026) a 6 and a 7 on one
 * pulley, frames inside frames, a roller's wet strokes and three strips of rooms sliding by. The earlier styles keep theirs, for greetings already made in them (the
 * send page wears them) and for personal greetings' mandala.
 *
 * Drawn in canvas pixels around the style picker (`region`, the row with the preview):
 * strongest beside it and fainter behind the form further down, so the fields stay
 * easy to read. Page-only, never part of a film or an export. Seeded, never
 * Math.random, so a frozen `?t=` capture is repeatable. Gold only on lit things.
 */
import { mulberry32 } from "../greeting/random.ts";
import type { Rect } from "../greeting/frame.ts";
import { isFilmStyleId, type FilmStyleId } from "../../shared/filmStyles.ts";
import { paletteOf } from "./palettes.ts";
import { AMBER, ROSE_GOLD, SILVER, WHITE_GOLD, clamp01, type Rgb } from "./timeline.ts";

export interface AmbienceEnv {
  W: number;
  H: number;
  t: number;
  /** The picker's row (arrows and preview), in canvas pixels. */
  region: Rect;
}

const TAU = Math.PI * 2;
const GOLD: Rgb = [255, 216, 107];
const CHAMP: Rgb = [236, 217, 164];
const CREAM: Rgb = [251, 248, 241];
const PALE: Rgb = [255, 244, 204];
const DIM: Rgb = [207, 200, 218];
const LANTERN: Rgb = [255, 180, 80];
const MOONLIGHT: Rgb = [150, 175, 235];
/** Handover Day's walnut, and the last light at its window. */
const WALNUT: Rgb = [176, 108, 66];
const DUSK: Rgb = [128, 146, 196];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${clamp01(a)})`;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Where the backdrop is drawn: the picker's box, and a unit of about one CSS pixel. */
interface Box {
  c: CanvasRenderingContext2D;
  u: number;
  cx: number;
  cy: number;
  /** The preview's height: the scale every scene is laid out in. */
  ph: number;
  top: number;
  bottom: number;
  right: number;
  W: number;
  H: number;
  t: number;
}

/** 1 beside the picker, easing to 0.4 behind the form further down. */
const near = (b: Box, y: number) => 1 - 0.6 * clamp01((y - (b.bottom + 0.4 * b.ph)) / (1.8 * b.ph));

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: Rgb, a: number) {
  if (a <= 0.002 || r <= 1) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(rgb, a));
  g.addColorStop(0.45, rgba(rgb, a * 0.45));
  g.addColorStop(1, rgba(rgb, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// ——— The ten backdrops ———

/** A great clockwork ring round the preview; a jewel runs the hours. */
function mandala(b: Box, k: number) {
  const { c, u, cx, cy, ph, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.95, CHAMP, 0.09 * k);
  const rho = ph * 0.6;
  const rot = t * 0.02 + Math.PI / 12;
  c.lineWidth = Math.max(1, u);
  c.strokeStyle = rgba(CHAMP, 0.15 * k);
  c.beginPath();
  c.arc(cx, cy, rho, 0, TAU);
  c.stroke();
  c.strokeStyle = rgba(CHAMP, 0.09 * k);
  c.beginPath();
  c.arc(cx, cy, rho * 1.09, 0, TAU);
  c.stroke();
  c.strokeStyle = rgba(CHAMP, 0.13 * k);
  c.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = rot + (i / 60) * TAU;
    const r0 = rho * (i % 5 === 0 ? 1.012 : 1.03);
    const r1 = rho * 1.06;
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  c.stroke();
  const lead = (t / 0.9) % 12;
  for (let i = 0; i < 12; i++) {
    const a = rot + (i / 12) * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * rho * 1.045;
    const y = cy + Math.sin(a) * rho * 1.045;
    const lit = Math.max(0, 1 - ((((lead - i) % 12) + 12) % 12) / 3);
    glow(c, x, y, 14 * u * (1 + lit), GOLD, (0.08 + 0.3 * lit) * k);
    c.fillStyle = rgba(lit > 0.05 ? GOLD : CHAMP, (0.32 + 0.55 * lit) * k);
    c.beginPath();
    c.arc(x, y, (1.8 + 1.4 * lit) * u, 0, TAU);
    c.fill();
  }
}

/** Champagne bubbles rising through the whole page, over a warm glow. */
function toast(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.85, CHAMP, 0.08 * k);
  glow(c, cx, b.bottom, ph * 1.0, AMBER, 0.14 * k);
  const rand = mulberry32(707);
  const n = Math.round(clamp((W * H) / (u * u * 3800), 40, 170));
  const span = H + 40 * u;
  c.lineWidth = Math.max(1, 0.9 * u);
  for (let i = 0; i < n; i++) {
    const x0 = rand() * W;
    const off = rand();
    const r = (1.6 + rand() * 3.4) * u;
    const v = (16 + rand() * 30) * u;
    const w = 0.6 + rand() * 1.2;
    const ph0 = rand() * TAU;
    const y = H + 20 * u - ((off * span + t * v) % span);
    const x = x0 + Math.sin(t * w + ph0) * 7 * u;
    const a = (0.3 + 0.45 * (r / (5 * u))) * near(b, y) * k;
    c.strokeStyle = rgba(PALE, a);
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.fillStyle = rgba(CREAM, a * 0.9);
    c.fillRect(x - r * 0.45, y - r * 0.5, Math.max(1, r * 0.35), Math.max(1, r * 0.35));
  }
}

/** Golden light pouring out of the doorway: rays, a pool on the floor, dust in the beam. */
function doors(b: Box, k: number) {
  const { c, u, cx, cy, ph, t } = b;
  c.globalCompositeOperation = "lighter";
  const breathe = 0.85 + 0.15 * Math.sin(t * 0.8);
  const ox = cx;
  const oy = cy - ph * 0.08;
  const L = ph * 1.9;
  const rot = t * 0.012;
  for (const [spread, a0] of [[1, 0.1], [0.45, 0.16]] as const) {
    const g = c.createRadialGradient(ox, oy, ph * 0.12, ox, oy, L);
    g.addColorStop(0, rgba(GOLD, a0 * k * breathe));
    g.addColorStop(0.22, rgba(GOLD, a0 * 0.75 * k * breathe));
    g.addColorStop(0.5, rgba(AMBER, a0 * 0.25 * k * breathe));
    g.addColorStop(1, rgba(AMBER, 0));
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = rot + (i / 16) * TAU + 0.15 * Math.sin(i * 2.3);
      const w = (0.035 + 0.03 * (((i * 37) % 5) / 5)) * spread;
      c.moveTo(ox, oy);
      c.arc(ox, oy, L, a - w, a + w);
      c.closePath();
    }
    c.fill();
  }
  glow(c, cx, cy, ph * 0.85, GOLD, 0.16 * k);
  glow(c, cx, cy, ph * 1.5, AMBER, 0.07 * k);
  c.save();
  c.translate(cx, b.bottom + 6 * u);
  c.scale(1, 0.12);
  glow(c, 0, 0, ph * 1.1, GOLD, 0.18 * k);
  c.restore();
  const rand = mulberry32(326);
  const reach = ph * 0.95;
  for (let i = 0; i < 40; i++) {
    const ang = rand() * TAU;
    const dist = (0.15 + rand() * 0.85) * reach;
    const sp = 0.15 + rand() * 0.3;
    const ph0 = rand() * TAU;
    const size = (0.8 + rand() * 1.4) * u;
    const x = cx + Math.cos(ang + t * 0.02) * dist + Math.sin(t * sp + ph0) * 10 * u;
    const y = cy + Math.sin(ang + t * 0.02) * dist * 0.9 + Math.sin(t * sp * 1.3 + ph0) * 8 * u;
    const a = (0.25 + 0.45 * Math.sin(t * (0.7 + sp) + ph0) ** 2) * (1 - dist / reach) * k;
    c.fillStyle = rgba(PALE, a);
    c.fillRect(x - size / 2, y - size / 2, size, size);
  }
}

/** A skyline along the foot of the preview, its windows lighting and going dark. */
function windows(b: Box, k: number) {
  const { c, u, cx, ph, W, t } = b;
  const ground = b.bottom - 2 * u;
  c.globalCompositeOperation = "lighter";
  const haze = c.createLinearGradient(0, ground - ph * 0.9, 0, ground);
  haze.addColorStop(0, rgba(AMBER, 0));
  haze.addColorStop(1, rgba(AMBER, 0.1 * k));
  c.fillStyle = haze;
  c.fillRect(0, ground - ph * 0.9, W, ph * 0.9);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = k;
  const rand = mulberry32(485);
  const ww = 5 * u;
  const wh = 7 * u;
  let x = -rand() * 30 * u;
  while (x < W) {
    const w = (30 + rand() * 46) * u;
    const tall = rand();
    const seed = rand() * 1000;
    const central = Math.abs(x + w / 2 - cx) < ph * 0.45 ? 1.15 : 1;
    const h = ph * (0.16 + tall * tall * 0.5) * central;
    const top = ground - h;
    const body = w - 3 * u;
    const g = c.createLinearGradient(0, top, 0, ground);
    g.addColorStop(0, "rgb(30,40,88)");
    g.addColorStop(1, "rgb(14,20,50)");
    c.fillStyle = g;
    c.fillRect(x, top, body, h);
    c.fillStyle = rgba(CHAMP, 0.14);
    c.fillRect(x, top, body, Math.max(1, u));
    const cols = Math.max(2, Math.floor((body - 8 * u) / (9 * u)));
    const rows = Math.floor((h - 12 * u) / (12 * u));
    const gx = (body - cols * ww) / (cols + 1);
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const s = hash(seed + r * 17.3 + col * 5.7);
        if (s < 0.5) continue;
        const on = Math.sin(t * (0.12 + s * 0.3) + s * 40) > -0.6;
        c.fillStyle = on ? rgba(GOLD, 0.5 + 0.4 * s) : "rgba(44,56,108,0.75)";
        c.fillRect(x + gx + col * (ww + gx), top + 9 * u + r * 12 * u, ww, wh);
      }
    }
    x += w;
  }
  const street = c.createLinearGradient(0, ground, 0, ground + ph * 0.6);
  street.addColorStop(0, "rgba(9,13,32,0.94)");
  street.addColorStop(1, "rgba(9,13,32,0)");
  c.fillStyle = street;
  c.fillRect(0, ground, W, ph * 0.6);
  c.globalAlpha = 1;
}

/** Paper lanterns drifting up the whole page, swaying, flames flickering. */
function lanterns(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, b.bottom + ph * 0.15, ph * 1.3, AMBER, 0.09 * k);
  const rand = mulberry32(597);
  const n = Math.round(clamp(H / (u * 62), 16, 90));
  const span = H + 120 * u;
  for (let i = 0; i < n; i++) {
    const depth = 0.45 + rand() * 0.55;
    const x0 = rand() * W;
    const off = rand();
    const sway = (5 + rand() * 7) * u;
    const sw = 0.3 + rand() * 0.4;
    const ph0 = rand() * TAU;
    const v = (9 + 16 * depth) * u;
    const w = (8 + 14 * depth) * u;
    const h = w * 1.3;
    const y = H + 60 * u - ((off * span + t * v) % span);
    const x = x0 + Math.sin(t * sw + ph0) * sway;
    const flick = 0.85 + 0.15 * Math.sin(t * 7 + ph0 * 3);
    const deep = near(b, y);
    const a = depth * deep * k;
    c.globalCompositeOperation = "lighter";
    glow(c, x, y, w * 2.8, LANTERN, 0.22 * a * flick);
    c.globalCompositeOperation = "source-over";
    const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, rgba([255, 241, 194], 0.9 * a * deep));
    g.addColorStop(1, rgba([240, 160, 75], 0.85 * a * deep));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - w * 0.36, y - h / 2);
    c.lineTo(x + w * 0.36, y - h / 2);
    c.quadraticCurveTo(x + w * 0.58, y, x + w * 0.42, y + h / 2);
    c.lineTo(x - w * 0.42, y + h / 2);
    c.quadraticCurveTo(x - w * 0.58, y, x - w * 0.36, y - h / 2);
    c.fill();
    c.globalCompositeOperation = "lighter";
    glow(c, x, y + h * 0.42, w * 0.55, PALE, 0.5 * a * flick);
  }
}

/** Star figures round the picker, drawn in as the style arrives, over a violet nebula. */
const FIGURES: ReadonlyArray<{ at: readonly [number, number]; pts: ReadonlyArray<readonly [number, number]>; links: ReadonlyArray<readonly [number, number]> }> = [
  // fx of the width, fy in preview heights from the picker's top
  {
    at: [0.14, 0.12],
    pts: [[0, 0.1], [0.32, 0.16], [0.6, 0.08], [0.88, 0.26], [1, 0.58], [0.72, 0.72], [0.6, 0.42]],
    links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  { at: [0.86, -0.42], pts: [[0, 0.12], [0.25, 0.5], [0.5, 0.2], [0.75, 0.55], [1, 0.08]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { at: [0.84, 0.62], pts: [[0.05, 0], [0.35, 0.3], [0, 0.62], [0.55, 0.78], [0.95, 0.5]], links: [[0, 1], [1, 2], [1, 3], [3, 4]] },
  { at: [0.15, 1.28], pts: [[0, 0.3], [0.3, 0], [0.62, 0.24], [0.45, 0.62], [0.9, 0.72]], links: [[0, 1], [1, 2], [2, 3], [2, 4]] },
];

function constellation(b: Box, k: number) {
  const { c, u, ph, W, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, W * 0.18, b.top + ph * 0.1, ph * 1.1, [96, 78, 180], 0.12 * k);
  glow(c, W * 0.86, b.top + ph * 0.95, ph * 0.95, [64, 96, 190], 0.1 * k);
  glow(c, b.cx, b.cy, ph * 0.8, CHAMP, 0.06 * k);
  const rand = mulberry32(714);
  for (let i = 0; i < 70; i++) {
    const x = rand() * W;
    const y = b.top - ph * 0.7 + rand() * ph * 3.2;
    const r = (0.8 + rand() * 1.3) * u;
    const tw = 0.5 + 0.5 * Math.sin(t * (0.8 + rand() * 1.6) + rand() * TAU);
    c.fillStyle = rgba(CREAM, (0.3 + 0.5 * tw) * near(b, y) * k);
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const s = Math.min(ph * 0.36, W * 0.24);
  const draw = clamp01(k * 1.15);
  c.lineWidth = Math.max(1, 0.9 * u);
  FIGURES.forEach((f, fi) => {
    const ox = f.at[0] * W - s / 2;
    const oy = b.top + f.at[1] * ph - s / 2;
    const P = f.pts.map(([px, py]) => [ox + px * s, oy + py * s] as const);
    c.strokeStyle = rgba(CHAMP, 0.26 * k);
    c.beginPath();
    f.links.forEach(([a, z], li) => {
      const part = clamp01(draw * f.links.length - li);
      if (part <= 0) return;
      c.moveTo(P[a][0], P[a][1]);
      c.lineTo(P[a][0] + (P[z][0] - P[a][0]) * part, P[a][1] + (P[z][1] - P[a][1]) * part);
    });
    c.stroke();
    P.forEach(([x, y], pi) => {
      const tw = 0.6 + 0.4 * Math.sin(t * (1 + ((fi + pi) % 3) * 0.4) + pi * 1.7 + fi);
      glow(c, x, y, 9 * u, WHITE_GOLD, 0.3 * tw * k);
      c.fillStyle = rgba(CREAM, (0.6 + 0.4 * tw) * k);
      c.beginPath();
      c.arc(x, y, 1.9 * u, 0, TAU);
      c.fill();
    });
  });
}

/** Fireworks bursting round the picker, one after another. */
function crown(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy - ph * 0.1, ph * 0.95, GOLD, 0.07 * k);
  const EVERY = 0.62;
  const LIFE = 2.6;
  const tones = [GOLD, WHITE_GOLD, ROSE_GOLD, CHAMP, SILVER];
  const now = Math.floor(t / EVERY);
  for (let n = Math.max(0, now - Math.ceil(LIFE / EVERY)); n <= now; n++) {
    const age = t - n * EVERY;
    if (age < 0 || age > LIFE) continue;
    const r = mulberry32(9000 + n * 31);
    const x = W * (0.06 + r() * 0.88);
    // beside the picker; above it only where no heading is (the open sky either side of the column)
    const inColumn = Math.abs(x - cx) < b.right - cx + 20 * u;
    const top = inColumn ? b.top - ph * 0.1 : Math.max(ph * 0.12, b.top - ph * 0.55);
    const y = top + r() * (b.bottom - ph * 0.05 - top);
    const R = (60 + r() * 80) * u;
    const tone = tones[Math.floor(r() * tones.length)];
    const fade = Math.pow(1 - age / LIFE, 1.6);
    const out = (s: number) => 1 - Math.exp(-Math.max(0, s) * 3.2);
    const fall = 14 * u * age * age;
    const lit = near(b, y) * k;
    if (age < 0.3) glow(c, x, y, R * 0.8, WHITE_GOLD, 0.35 * (1 - age / 0.3) * lit);
    glow(c, x, y + fall * 0.6, R * 1.1, tone, 0.06 * fade * lit);
    // each spark: a tail that shortens as it slows (never to nothing), and a bright tip that twinkles
    c.lineCap = "round";
    c.lineWidth = Math.max(1, 1.5 * u);
    c.strokeStyle = rgba(tone, 0.8 * fade * lit);
    c.beginPath();
    const tips: Array<[number, number, number]> = [];
    for (let s = 0; s < 32; s++) {
      const a = (s / 32) * TAU + r() * 0.12;
      const len = R * (0.75 + r() * 0.3);
      const d1 = len * out(age);
      const tail = Math.max(len * (out(age) - out(age - 0.2)), 7 * u);
      const x1 = x + Math.cos(a) * d1;
      const y1 = y + Math.sin(a) * d1 + fall;
      c.moveTo(x1 - Math.cos(a) * tail, y1 - Math.sin(a) * tail - 2.5 * u * age);
      c.lineTo(x1, y1);
      tips.push([x1, y1, 0.55 + 0.45 * Math.sin(t * 22 + s * 1.9)]);
    }
    c.stroke();
    for (const [px, py, tw] of tips) {
      c.fillStyle = rgba(WHITE_GOLD, 0.95 * fade * tw * lit);
      c.fillRect(px - 1.3 * u, py - 1.3 * u, 2.6 * u, 2.6 * u);
    }
  }
}

/** Calendar pages, 31 and 1, fluttering down the page. */
function calendar(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.9, CHAMP, 0.08 * k);
  c.globalCompositeOperation = "source-over";
  const rand = mulberry32(950);
  const n = Math.round(clamp(H / (u * 105), 12, 56));
  const span = H + 160 * u;
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let i = 0; i < n; i++) {
    const depth = 0.5 + rand() * 0.5;
    const x0 = rand() * W;
    const off = rand();
    const flipRate = 0.9 + 0.4 * rand();
    const v = (10 + 14 * depth) * u;
    const w = (20 + 18 * depth) * u;
    const h = w * 1.18;
    const y = -80 * u + ((off * span + t * v) % span);
    const sway = Math.sin(t * (0.5 + depth * 0.3) + i) * 18 * u;
    const rot = Math.sin(t * 0.7 + i * 1.7) * 0.45;
    const flip = Math.cos(t * flipRate + i);
    const a = depth * near(b, y) * k;
    const first = i % 3 === 0;
    c.save();
    c.translate(x0 + sway, y);
    c.rotate(rot);
    c.scale(Math.max(0.08, Math.abs(flip)), 1);
    roundRect(c, -w / 2, -h / 2, w, h, 2.5 * u);
    c.fillStyle = rgba([26, 35, 79], 0.92 * a);
    c.fill();
    c.strokeStyle = rgba(CHAMP, 0.3 * a);
    c.lineWidth = Math.max(1, 0.8 * u);
    c.stroke();
    c.fillStyle = rgba(CHAMP, 0.5 * a);
    c.fillRect(-w / 2 + u, -h / 2 + u, w - 2 * u, h * 0.2);
    c.fillStyle = rgba(first ? CHAMP : DIM, 0.8 * a);
    c.font = `600 ${Math.round(h * 0.42)}px "Bodoni Moda", Georgia, serif`;
    c.fillText(first ? "1" : "31", 0, h * 0.12);
    c.restore();
  }
}

/** The light out of the open box rising behind the preview, and ribbon confetti. */
function gift(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  const base = b.top + ph * 0.55;
  const topY = Math.max(0, b.top - ph * 0.95);
  const breathe = 0.85 + 0.15 * Math.sin(t * 0.9);
  for (let i = 0; i < 5; i++) {
    const wide = 1 - i * 0.17;
    const g = c.createLinearGradient(0, base, 0, topY);
    g.addColorStop(0, rgba(GOLD, 0.07 * k * breathe));
    g.addColorStop(0.45, rgba(GOLD, 0.045 * k * breathe));
    g.addColorStop(1, rgba(GOLD, 0));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx - ph * 0.2 * wide, base);
    c.lineTo(cx + ph * 0.2 * wide, base);
    c.lineTo(cx + ph * 0.8 * wide, topY);
    c.lineTo(cx - ph * 0.8 * wide, topY);
    c.closePath();
    c.fill();
  }
  glow(c, cx, b.top, ph * 0.7, GOLD, 0.12 * k);
  glow(c, cx, b.bottom, ph * 0.7, ROSE_GOLD, 0.08 * k);
  c.globalCompositeOperation = "source-over";
  const rand = mulberry32(1051);
  const tones = [CHAMP, PALE, ROSE_GOLD, SILVER, CREAM];
  const n = Math.round(clamp((W * H) / (u * u * 5200), 40, 140));
  const span = H + 40 * u;
  for (let i = 0; i < n; i++) {
    const x0 = rand() * W;
    const off = rand();
    const v = (18 + rand() * 26) * u;
    const spin = 1 + rand() * 3;
    const ph0 = rand() * TAU;
    const tone = tones[Math.floor(rand() * tones.length)];
    const y = -20 * u + ((off * span + t * v) % span);
    const x = x0 + Math.sin(t * 0.8 + ph0) * 14 * u;
    c.save();
    c.translate(x, y);
    c.rotate(t * spin * 0.6 + ph0);
    c.scale(1, Math.cos(t * spin + ph0));
    c.fillStyle = rgba(tone, 0.6 * near(b, y) * k);
    c.fillRect(-1.6 * u, -4 * u, 3.2 * u, 8 * u);
    c.restore();
  }
}

/** A full moon over the top corner, moonlight on the frame, thin clouds drifting by. */
function moon(b: Box, k: number) {
  const { c, u, cx, ph, W, t } = b;
  const mr = ph * 0.12;
  const mx = Math.min(W - mr * 1.15, b.right + ph * 0.45);
  const my = Math.max(mr * 1.4, b.top - ph * 0.5);
  c.globalCompositeOperation = "lighter";
  glow(c, mx, my, ph * 1.7, MOONLIGHT, 0.1 * k);
  glow(c, mx, my, mr * 3.2, SILVER, 0.22 * k);
  glow(c, cx, b.top + ph * 0.3, ph * 0.9, MOONLIGHT, 0.06 * k);
  c.globalCompositeOperation = "source-over";
  const disc = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  disc.addColorStop(0, rgba(CREAM, 0.95 * k));
  disc.addColorStop(1, rgba([214, 222, 240], 0.9 * k));
  c.fillStyle = disc;
  c.beginPath();
  c.arc(mx, my, mr, 0, TAU);
  c.fill();
  for (const [dx, dy, rr, a] of [
    [-0.3, -0.1, 0.28, 0.1],
    [0.2, 0.25, 0.22, 0.08],
    [0.15, -0.35, 0.14, 0.07],
    [-0.1, 0.42, 0.12, 0.06],
  ] as const) {
    c.fillStyle = rgba([150, 160, 190], a * k);
    c.beginPath();
    c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU);
    c.fill();
  }
  c.globalCompositeOperation = "lighter";
  const span = W + ph * 2;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 0.31 * span + t * (5 + i * 2) * u) % span) - ph;
    const y = b.top + ph * (-0.4 + i * 0.42);
    c.save();
    c.translate(x, y);
    c.scale(1, 0.16);
    glow(c, 0, 0, ph * (0.5 + 0.1 * i), [175, 192, 235], 0.07 * k);
    c.restore();
  }
}

// ——— The studio's rooms ———

/** A soft oval glow: a round one squashed to `ry`. */
function oval(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rgb: Rgb, a: number) {
  if (a <= 0.002 || rx <= 1) return;
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  glow(c, 0, 0, rx, rgb, a);
  c.restore();
}

/** Drawing Set: a board's fine grid over the page, with compass arcs turning at its edges. */
function drawing(b: Box, k: number) {
  const { c, u, W, H, ph, t } = b;
  const { line } = paletteOf("drawing");
  const step = Math.max(8, 28 * u);
  c.lineWidth = Math.max(1, u);
  c.strokeStyle = rgba(line, 0.05 * k);
  c.beginPath();
  for (let x = (W / 2) % step; x < W; x += step) {
    c.moveTo(x, 0);
    c.lineTo(x, H);
  }
  c.stroke();
  for (let y = step; y < H; y += step) {
    c.strokeStyle = rgba(line, 0.08 * near(b, y) * k);
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  c.lineWidth = Math.max(1, 1.2 * u);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.1 + i * 1.7;
    const x = i % 2 ? W : 0;
    const y = b.top + ph * (i * 0.42 - 0.1);
    const r = ph * (0.22 + 0.06 * i);
    c.strokeStyle = rgba(line, 0.28 * near(b, y) * k);
    c.beginPath();
    c.arc(x, y, r, a, a + 2.2);
    c.lineTo(x, y);
    c.stroke();
  }
}

/** Travertine Threshold: the stone's strata across the page, a brass arch round the preview. */
function threshold(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("threshold");
  for (let i = 0; i < 26; i++) {
    const y = (i * H) / 26 + Math.sin(i * 3) * 4 * u;
    c.fillStyle = rgba(p.body ?? p.line, (0.03 + (i % 3) * 0.016) * near(b, y) * k);
    c.fillRect(0, y, W, (3 + (i % 4) * 3) * u);
  }
  c.lineWidth = Math.max(1, 1.8 * u);
  for (const [reach, a] of [
    [0.46, 0.34],
    [0.52, 0.16],
  ] as const) {
    const r = ph * reach;
    const top = b.top - ph * (reach - 0.38);
    c.strokeStyle = rgba(p.metal ?? p.lit, a * k);
    c.beginPath();
    c.moveTo(cx - r, b.bottom + ph * 0.5);
    c.lineTo(cx - r, top + r);
    c.arc(cx, top + r, r, Math.PI, 0);
    c.lineTo(cx + r, b.bottom + ph * 0.5);
    c.stroke();
  }
  c.globalCompositeOperation = "lighter";
  oval(c, cx, cy, ph * 0.9, ph * 0.7, p.lit, (0.14 + 0.04 * Math.sin(t * 0.8)) * k);
}

/** Where the pendants hang: across the page, and down from the preview's top in its heights. */
const PENDANTS: ReadonlyArray<readonly [number, number]> = [
  [0.06, 0.14],
  [0.17, 0.62],
  [0.3, -0.08],
  [0.72, -0.02],
  [0.84, 0.66],
  [0.95, 0.24],
];

/** Pendant Hour: opal globes on brass cords, swaying a little. */
function pendant(b: Box, k: number) {
  const { c, u, ph, W, t } = b;
  const p = paletteOf("pendant");
  c.lineWidth = Math.max(1, u);
  PENDANTS.forEach(([fx, fy], i) => {
    const x = W * fx + Math.sin(t * 0.8 + i) * 4 * u;
    const y = b.top + ph * fy;
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = rgba(p.metal ?? p.lit, 0.28 * k);
    c.beginPath();
    c.moveTo(W * fx, 0);
    c.lineTo(x, y);
    c.stroke();
    c.globalCompositeOperation = "lighter";
    // behind the words, so soft
    glow(c, x, y, 56 * u, p.lit, 0.2 * near(b, y) * k);
    c.fillStyle = rgba(CREAM, 0.3 * near(b, y) * k);
    c.beginPath();
    c.arc(x, y, 6 * u, 0, TAU);
    c.fill();
  });
}

/** Lime Plaster: the trowel's sweeps over the wall, and a raking light crossing it. */
function limePlaster(b: Box, k: number) {
  const { c, u, W, H, ph, t } = b;
  const p = paletteOf("plaster");
  const rand = mulberry32(404);
  c.lineCap = "round";
  for (let i = 0; i < 18; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = (60 + rand() * 120) * u;
    const a = rand() * TAU;
    c.lineWidth = (18 + rand() * 34) * u;
    c.strokeStyle = i % 3 ? rgba(p.pale, 0.05 * near(b, y) * k) : rgba([30, 6, 0], 0.16 * k);
    c.beginPath();
    c.arc(x, y, r, a, a + 1.4);
    c.stroke();
  }
  c.globalCompositeOperation = "lighter";
  oval(c, W * (0.5 + 0.4 * Math.sin(t * 0.25)), b.top - ph * 0.2, W * 0.6, ph * 0.9, p.lit, 0.16 * k);
}

/** Brass Inlay: terrazzo chips, and a rosette in brass strip turning round the preview. */
function inlay(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("inlay");
  const metal = p.metal ?? p.lit;
  const chips = [metal, p.pale, p.body ?? p.line];
  const rand = mulberry32(505);
  for (let i = 0; i < 110; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = (2 + rand() * rand() * 9) * u;
    const a = rand() * TAU;
    c.fillStyle = rgba(chips[i % chips.length]!, 0.16 * near(b, y) * k);
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.lineTo(x + Math.cos(a + 2.2) * r * 0.8, y + Math.sin(a + 2.2) * r * 0.8);
    c.lineTo(x + Math.cos(a + 4.1) * r, y + Math.sin(a + 4.1) * r);
    c.closePath();
    c.fill();
  }
  c.translate(cx, cy);
  c.rotate(t * 0.04);
  c.strokeStyle = rgba(metal, 0.24 * k);
  c.lineWidth = Math.max(1, 1.4 * u);
  for (const reach of [0.72, 0.65, 0.4]) {
    c.beginPath();
    c.arc(0, 0, ph * reach, 0, TAU);
    c.stroke();
  }
  const R = ph * 0.65;
  for (let i = 0; i < 12; i++) {
    const [a, m, z] = [i, i + 1, i + 2].map((n) => (n / 12) * TAU) as [number, number, number];
    c.beginPath();
    c.moveTo(Math.cos(a) * R, Math.sin(a) * R);
    c.quadraticCurveTo(Math.cos(m) * R * 0.46, Math.sin(m) * R * 0.46, Math.cos(z) * R, Math.sin(z) * R);
    c.stroke();
  }
}

/** Courtyard Light: a shaft of evening light, and leaves at the sides of the page. */
function courtyard(b: Box, k: number) {
  const { c, u, W, H, ph, t } = b;
  const p = paletteOf("courtyard");
  c.globalCompositeOperation = "lighter";
  const x = W * (0.55 + 0.2 * Math.sin(t * 0.2));
  c.fillStyle = rgba(p.lit, 0.07 * k);
  c.beginPath();
  c.moveTo(x, 0);
  c.lineTo(x + W * 0.3, 0);
  c.lineTo(x - W * 0.3, H);
  c.lineTo(x - W * 0.6, H);
  c.closePath();
  c.fill();
  oval(c, b.cx, b.bottom, ph * 0.9, ph * 0.5, p.lit, 0.1 * k);
  c.globalCompositeOperation = "source-over";
  const rand = mulberry32(606);
  for (let i = 0; i < 110; i++) {
    const reach = rand() * rand() * W * 0.22;
    const y = H * 0.08 + rand() * H * 0.92;
    const rx = (11 + rand() * 11) * u;
    const a = rand() * Math.PI;
    c.fillStyle = i % 4 ? rgba([8, 14, 10], 0.6 * k) : rgba([150, 176, 140], 0.2 * near(b, y) * k);
    c.beginPath();
    c.ellipse((i % 2 ? W - reach : reach) + Math.sin(t * 0.7 + i) * 3 * u, y, rx, rx * 0.36, a, 0, TAU);
    c.fill();
  }
}

/** The samples floating by a Material Board: face, its grain, across the page, down in preview heights, size. */
const SAMPLES: ReadonlyArray<readonly [string, string, number, number, number]> = [
  ["#c4a47c", "#8d6f4b", 0, 0.1, 92],
  ["#1d5a44", "#dcefe3", 1, 0.18, 100],
  ["#6a3f22", "#2a1408", -0.01, 0.66, 76],
  ["#b65f3c", "#e29a76", 1.01, 0.74, 92],
  ["#d8ccb6", "#9d8b6c", -0.04, 1.26, 96],
  ["#7c8a72", "#aab79c", 1.04, 1.32, 90],
];

/** Material Board: samples of stone, timber, clay and cloth drifting at the page's edges. */
function board(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, t } = b;
  c.globalCompositeOperation = "lighter";
  oval(c, cx, cy, ph * 0.85, ph * 0.7, paletteOf("board").lit, 0.08 * k);
  c.globalCompositeOperation = "source-over";
  c.lineWidth = Math.max(1, 1.6 * u);
  SAMPLES.forEach(([face, grain, fx, fy, size], i) => {
    const y = b.top + ph * fy + Math.sin(t * 0.5 + i) * 6 * u;
    const s = size * u;
    c.save();
    c.translate(W * fx, y);
    c.rotate((i % 2 ? 1 : -1) * 0.12 + Math.sin(t * 0.3 + i) * 0.02);
    c.globalAlpha = 0.42 * near(b, y) * k;
    c.fillStyle = face;
    c.fillRect(-s / 2, -s / 2, s, s);
    c.strokeStyle = grain;
    c.beginPath();
    for (let j = 1; j < 6; j++) {
      const d = -s / 2 + (j * s) / 6;
      c.moveTo(-s / 2, d);
      c.bezierCurveTo(-s / 6, d + 5 * u, s / 6, d - 7 * u, s / 2, d + 2 * u);
    }
    c.stroke();
    c.restore();
  });
}

/** Candlelit Table: a row of candles along the page's foot. */
function table(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("table");
  c.globalCompositeOperation = "lighter";
  oval(c, cx, cy, ph * 0.85, ph * 0.7, p.lit, 0.07 * k);
  oval(c, W / 2, H, W * 0.7, ph * 0.5, p.lit, 0.14 * k);
  for (let i = 0; i < 7; i++) {
    const x = W * (0.06 + i * 0.147);
    const top = H - (40 + (i % 3) * 22) * u;
    const f = 1 + 0.1 * Math.sin(t * 9 + i * 2.3);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = rgba(CREAM, 0.45 * k);
    c.fillRect(x - 3 * u, top, 6 * u, H - top);
    c.globalCompositeOperation = "lighter";
    glow(c, x, top - 12 * u, 46 * u * f, p.lit, 0.45 * k);
    c.fillStyle = rgba(PALE, 0.85 * k);
    c.beginPath();
    c.ellipse(x + Math.sin(t * 2.6 + i) * u, top - 11 * u, 4 * u, 10 * u * f, 0, 0, TAU);
    c.fill();
  }
}

/** Fluted Reveal: reeded glass over the whole page, a light moving behind it. */
function fluted(b: Box, k: number) {
  const { c, u, cy, ph, W, H, t } = b;
  const fw = Math.max(10, 24 * u);
  for (let x = 0; x < W; x += fw) {
    const g = c.createLinearGradient(x, 0, x + fw, 0);
    g.addColorStop(0, rgba([0, 0, 0], 0.2 * k));
    g.addColorStop(0.35, rgba([220, 255, 250], 0.07 * k));
    g.addColorStop(1, rgba([0, 0, 0], 0.16 * k));
    c.fillStyle = g;
    c.fillRect(x, 0, fw, H);
  }
  c.globalCompositeOperation = "lighter";
  oval(c, W * (0.5 + 0.35 * Math.sin(t * 0.3)), cy, W * 0.45, ph * 0.7, paletteOf("fluted").lit, 0.15 * k);
}

/** Twelve Steps: a flight climbing the foot of the page, lit tread after tread. */
function stairs(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("stairs");
  c.globalCompositeOperation = "lighter";
  oval(c, cx, cy, ph * 0.85, ph * 0.75, p.lit, 0.07 * k);
  c.lineWidth = Math.max(1, 1.6 * u);
  const run = W / 12;
  const rise = H * 0.038;
  for (let i = 0; i < 12; i++) {
    const x = i * run;
    const y = H - (i + 1) * rise;
    const lit = 0.5 + 0.5 * Math.sin(t * 1.4 - i * 0.55);
    c.fillStyle = rgba(p.body ?? p.line, 0.06 * k);
    c.fillRect(x, y, W - x, rise);
    c.strokeStyle = rgba(p.lit, (0.16 + 0.5 * lit) * k);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + run, y);
    c.stroke();
  }
}

// ——— The six project films (21 Dec 2026) ———

/** The sketch's marker colours, as tried on its test strip. */
const MARKERS: readonly Rgb[] = [
  [201, 162, 106],
  [156, 61, 31],
  [138, 154, 123],
  [217, 137, 28],
  [96, 116, 128],
  [176, 69, 42],
];

/** Concept Sketch: pencil construction lines running to two vanishing points, one drawn at a time, and marker swatches at the page's edges. */
function sketch(b: Box, k: number) {
  const { c, u, ph, W, t } = b;
  const paper = paletteOf("sketch").pale;
  const hy = b.top + ph * 0.42;
  const pen = Math.floor(t / 1.8) % 18;
  const drawn = (t % 1.8) / 1.8;
  c.lineCap = "round";
  for (let i = 0; i < 18; i++) {
    const left = i < 9;
    const j = i % 9;
    const vx = left ? -W * 0.4 : W * 1.4;
    const ex = left ? W : 0;
    const ey = hy + (j - 3) * ph * 0.34;
    const a = (i === pen ? 0.16 : 0.06) * near(b, ey) * k;
    const reach = i === pen ? 0.15 + 0.85 * drawn : 1;
    c.lineWidth = Math.max(1, (i === pen ? 1.3 : 0.9) * u);
    c.strokeStyle = rgba(paper, a);
    c.beginPath();
    c.moveTo(ex, ey);
    c.lineTo(ex + (vx - ex) * reach * 0.62, ey + (hy - ey) * reach * 0.62);
    c.stroke();
  }
  // marker swatches peeking in at the page's edges, half off it, faint, so none sits under the words
  MARKERS.forEach((col, i) => {
    const y = b.top + ph * (i * 0.36 - 0.08) + Math.sin(t * 0.5 + i) * 4 * u;
    const x = i % 2 ? W + 2 * u : -2 * u;
    c.save();
    c.translate(x, y);
    c.rotate((i % 2 ? 1 : -1) * 0.1);
    c.fillStyle = rgba(col, 0.2 * near(b, y) * k);
    roundRect(c, -18 * u, -10 * u, 36 * u, 20 * u, 5 * u);
    c.fill();
    c.restore();
  });
  c.globalCompositeOperation = "lighter";
  oval(c, b.cx, b.cy, ph * 0.85, ph * 0.7, paper, 0.05 * k);
}

/** Floor Plan: a plan's walls and door swings in ivory across the page, its ceiling lights coming on in turn. */
function plan(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  const p = paletteOf("plan");
  const cell = Math.max(48, ph * 0.32);
  const x0 = cx - Math.ceil(cx / cell) * cell;
  const y0 = b.top - Math.ceil(b.top / cell) * cell;
  const rand = mulberry32(909);
  c.lineCap = "square";
  const lights: Array<readonly [number, number, number]> = [];
  let n = 0;
  for (let y = y0; y < H; y += cell) {
    const a = 0.1 * near(b, y) * k;
    for (let x = x0; x < W; x += cell) {
      c.lineWidth = Math.max(1, 2.4 * u);
      c.strokeStyle = rgba(p.line, a);
      c.beginPath();
      // the cell's top wall, and its left wall, each sometimes with a door
      const top = rand();
      const side = rand();
      const door = rand();
      if (top < 0.7) {
        c.moveTo(x, y);
        c.lineTo(x + (door < 0.5 ? cell * 0.62 : cell), y);
      }
      if (side < 0.6) {
        c.moveTo(x, y);
        c.lineTo(x, y + (door >= 0.5 ? cell * 0.62 : cell));
      }
      c.stroke();
      c.lineWidth = Math.max(1, 0.9 * u);
      c.strokeStyle = rgba(p.line, a * 0.7);
      c.beginPath();
      if (top < 0.7 && door < 0.5) c.arc(x + cell * 0.62, y, cell * 0.38, 0, Math.PI / 2);
      else if (side < 0.6 && door >= 0.5) c.arc(x, y + cell * 0.62, cell * 0.38, 0, Math.PI / 2);
      c.stroke();
      if (rand() < 0.45) lights.push([x + cell / 2, y + cell / 2, n++]);
    }
  }
  c.globalCompositeOperation = "lighter";
  for (const [x, y, i] of lights) {
    const lit = Math.max(0, Math.sin(t * 0.7 - i * 0.9));
    const a = near(b, y) * k;
    glow(c, x, y, (16 + 22 * lit) * u, p.lit, (0.05 + 0.22 * lit) * a);
    // the lamp's own point stays faint: a bright dot inside a line of the page's words reads as a stray full stop
    c.fillStyle = rgba(p.pale, (0.06 + 0.2 * lit) * a);
    c.beginPath();
    c.arc(x, y, 1.8 * u, 0, TAU);
    c.fill();
  }
}

/** The fan deck's twelve families, cool to warm. */
const SHADES: readonly Rgb[] = [
  [138, 120, 150],
  [75, 101, 129],
  [29, 84, 89],
  [90, 131, 116],
  [140, 156, 118],
  [198, 151, 74],
  [205, 191, 166],
  [198, 166, 121],
  [190, 137, 45],
  [173, 127, 108],
  [180, 91, 57],
  [139, 57, 33],
];

/** Colour of the Year: paint strips fanning slowly from the page's lower corners, under a spotlight. */
function fandeck(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  const p = paletteOf("fandeck");
  c.globalCompositeOperation = "lighter";
  oval(c, cx, b.top, ph * 0.7, ph * 1.1, p.pale, 0.07 * k);
  c.globalCompositeOperation = "source-over";
  const L = Math.min(W * 0.62, ph * 1.5);
  const sw = L * 0.12;
  for (const side of [-1, 1] as const) {
    const px = side < 0 ? -sw : W + sw;
    const py = H + 10 * u;
    const spread = 0.95 + 0.1 * Math.sin(t * 0.3 + side);
    SHADES.forEach((col, i) => {
      const turn = side * (0.12 + (i / 11) * spread);
      c.save();
      c.translate(px, py);
      c.rotate(turn);
      c.globalAlpha = 0.2 * near(b, py - L * 0.7) * k;
      for (let j = 0; j < 4; j++) {
        c.fillStyle = rgba(mix(col, [255, 255, 255], j * 0.16), 1);
        c.fillRect(-sw / 2, -L + (j * L) / 4, sw, L / 4 - 1.5 * u);
      }
      c.restore();
    });
  }
}

/** The Model: an isometric grid across the page, and blocks of the model hanging at its edges. */
function model(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("model");
  const step = Math.max(16, ph * 0.1);
  const slope = Math.tan(Math.PI / 6);
  const fade = c.createLinearGradient(0, 0, 0, H);
  const mid = clamp01((b.bottom + 0.4 * ph) / H);
  const low = clamp01((b.bottom + 2.2 * ph) / H);
  fade.addColorStop(0, rgba(p.line, 0.06 * k));
  fade.addColorStop(mid, rgba(p.line, 0.06 * k));
  fade.addColorStop(Math.max(mid, low), rgba(p.line, 0.024 * k));
  fade.addColorStop(1, rgba(p.line, 0.024 * k));
  c.strokeStyle = fade;
  c.lineWidth = Math.max(1, 0.9 * u);
  c.beginPath();
  const span = W * slope;
  for (let o = -span; o < H + span; o += step / Math.cos(Math.PI / 6)) {
    c.moveTo(0, o);
    c.lineTo(W, o + span);
    c.moveTo(0, o + span);
    c.lineTo(W, o);
  }
  c.stroke();
  c.globalCompositeOperation = "lighter";
  oval(c, cx, cy, ph * 0.85, ph * 0.7, p.lit, 0.07 * k);
  c.globalCompositeOperation = "source-over";
  const BLOCKS = [
    [0.07, 0.15, 34],
    [0.93, 0.42, 42],
    [0.09, 1.05, 40],
    [0.91, 1.38, 30],
  ] as const;
  BLOCKS.forEach(([fx, fy, size], i) => {
    const x = W * fx;
    const y = b.top + ph * fy + Math.sin(t * 0.5 + i) * 5 * u;
    const s = size * u;
    const a = near(b, y) * k;
    const top: Array<readonly [number, number]> = [
      [x, y - s * 0.5],
      [x + s * 0.87, y],
      [x, y + s * 0.5],
      [x - s * 0.87, y],
    ];
    const face = (pts: ReadonlyArray<readonly [number, number]>, col: Rgb, alpha: number) => {
      c.fillStyle = rgba(col, alpha * a);
      c.beginPath();
      pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.fill();
    };
    face(top, p.line, 0.2);
    face([top[3], top[2], [x, y + s * 1.3], [x - s * 0.87, y + s * 0.8]], p.body ?? p.line, 0.2);
    face([top[2], top[1], [x + s * 0.87, y + s * 0.8], [x, y + s * 1.3]], mix(p.body ?? p.line, [0, 0, 0], 0.35), 0.2);
  });
}

/** Lit Shelf: a wall of niches across the page, their LED strips coming on in turn. */
function shelf(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  const p = paletteOf("shelf");
  const oak = mix(p.metal ?? p.lit, [120, 80, 40], 0.4);
  const nw = ph * 0.46;
  const nh = ph * 0.3;
  const gap = ph * 0.07;
  const x0 = cx - nw / 2 - Math.ceil((cx - nw / 2) / (nw + gap)) * (nw + gap);
  let i = 0;
  for (let y = b.top - nh; y < H; y += nh + gap) {
    for (let x = x0; x < W; x += nw + gap) {
      const a = near(b, y) * k;
      const lit = Math.max(0, Math.sin(t * 0.55 - i * 0.8));
      c.globalCompositeOperation = "source-over";
      c.strokeStyle = rgba(oak, 0.07 * a);
      c.lineWidth = Math.max(1, 1.6 * u);
      c.strokeRect(x, y, nw, nh);
      c.globalCompositeOperation = "lighter";
      const wash = c.createLinearGradient(0, y, 0, y + nh);
      wash.addColorStop(0, rgba(p.edge, (0.02 + 0.08 * lit) * a));
      wash.addColorStop(1, rgba(p.edge, 0));
      c.fillStyle = wash;
      c.fillRect(x, y, nw, nh);
      // the niche's strip, kept low: the page's words cross these niches
      c.fillStyle = rgba(p.lit, (0.05 + 0.2 * lit) * a);
      c.fillRect(x + 4 * u, y + 2 * u, nw - 8 * u, 1.6 * u);
      i++;
    }
  }
}

/** Before & After: a slider sweeping the page; behind it the room is warm, ahead of it the site is bare cement. */
function reveal(b: Box, k: number) {
  const { c, u, cy, ph, W, H, t } = b;
  const p = paletteOf("reveal");
  const x = W * (0.5 + 0.42 * Math.sin(t * 0.22));
  c.fillStyle = rgba([138, 143, 147], 0.04 * k);
  c.fillRect(x, 0, W - x, H);
  c.globalCompositeOperation = "lighter";
  oval(c, x * 0.5, cy, Math.max(40 * u, x * 0.6), ph * 0.9, p.lit, 0.09 * k);
  c.globalCompositeOperation = "source-over";
  // the slider's line fades out above and below its handle, so it never runs through the page's words
  const line = c.createLinearGradient(0, cy - ph * 0.75, 0, cy + ph * 0.75);
  line.addColorStop(0, rgba(CREAM, 0));
  line.addColorStop(0.5, rgba(CREAM, 0.16 * k));
  line.addColorStop(1, rgba(CREAM, 0));
  c.strokeStyle = line;
  c.lineWidth = Math.max(1, 1.5 * u);
  c.beginPath();
  c.moveTo(x, cy - ph * 0.75);
  c.lineTo(x, cy + ph * 0.75);
  c.stroke();
  c.fillStyle = rgba([20, 20, 26], 0.5 * k);
  c.beginPath();
  c.arc(x, cy, 15 * u, 0, TAU);
  c.fill();
  c.strokeStyle = rgba(CREAM, 0.38 * k);
  c.stroke();
  c.beginPath();
  for (const d of [-1, 1]) {
    c.moveTo(x + d * 4 * u, cy - 4 * u);
    c.lineTo(x + d * 8 * u, cy);
    c.lineTo(x + d * 4 * u, cy + 4 * u);
  }
  c.stroke();
}

/** 2027 mm: steel tapes drawn slowly to and fro across the page, and a laser level's cross held behind the preview. */
function measure(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("measure");
  const every = ph * 0.46;
  const mm = 5.4 * u;
  let n = 0;
  for (let y = b.top - every * 0.42; y < H + every; y += every, n++) {
    const a = near(b, y) * k;
    const wide = 25 * u;
    const right = n % 2 === 0;
    // how far this tape is out, and how far its scale has slid with it
    const out = W * (0.52 + 0.3 * Math.sin(t * (0.09 + 0.02 * (n % 3)) + n * 2.1));
    const x0 = right ? 0 : W - out;
    const x1 = right ? out : W;
    const g = c.createLinearGradient(right ? 0 : W, 0, right ? out : W - out, 0);
    g.addColorStop(0, rgba(p.lit, 0.02 * a));
    g.addColorStop(1, rgba(p.lit, 0.085 * a));
    c.fillStyle = g;
    c.fillRect(x0, y, x1 - x0, wide);
    // its marks, in one path: every fifth longer, every tenth across the blade
    c.fillStyle = rgba(p.pale, 0.095 * a);
    c.beginPath();
    const marks = Math.floor(out / mm);
    for (let i = 1; i < marks; i++) {
      const x = right ? out - i * mm : W - out + i * mm;
      c.rect(x, y, Math.max(1, 0.8 * u), wide * (i % 10 === 0 ? 0.86 : i % 5 === 0 ? 0.52 : 0.28));
    }
    c.fill();
    // the case at its end
    const end = right ? x1 : x0;
    const s = 40 * u;
    c.fillStyle = rgba(p.lit, 0.1 * a);
    c.strokeStyle = rgba(p.lit, 0.17 * a);
    c.lineWidth = Math.max(1, 1.3 * u);
    c.beginPath();
    if (c.roundRect) c.roundRect(right ? end : end - s, y - s * 0.62, s, s * 1.26, 10 * u);
    else c.rect(right ? end : end - s, y - s * 0.62, s, s * 1.26);
    c.fill();
    c.stroke();
  }
  // the laser's cross: one level line and one plumb line, wavering no more than a light does
  const beam = (0.2 + 0.03 * Math.sin(t * 1.1)) * k;
  const px = cx + 0.62 * ph * Math.sin(t * 0.07);
  c.globalCompositeOperation = "lighter";
  for (const [w, a] of [[9, 0.22], [1.4, 1]] as const) {
    const level = c.createLinearGradient(cx - 1.5 * ph, 0, cx + 1.5 * ph, 0);
    for (const [at, q] of [[0, 0.25], [0.5, 1], [1, 0.25]] as const) level.addColorStop(at, rgba(p.edge, beam * a * q));
    c.fillStyle = level;
    c.fillRect(0, cy - (w * u) / 2, W, w * u);
    const plumb = c.createLinearGradient(0, b.top - 0.4 * ph, 0, b.bottom + 1.2 * ph);
    for (const [at, q] of [[0, 0.1], [0.4, 0.8], [1, 0]] as const) plumb.addColorStop(at, rgba(p.edge, beam * a * q));
    c.fillStyle = plumb;
    c.fillRect(px - (w * u) / 2, 0, w * u, H);
  }
  glow(c, px, cy, 46 * u, p.edge, 0.3 * k);
}

/** Modular Kitchen: runs of units in elevation across the page, a strip of light travelling under the wall cabinets. */
function kitchen(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  const p = paletteOf("kitchen");
  const front = p.body ?? p.edge;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, b.cy, ph * 1.05, p.glow, 0.07 * k);
  c.globalCompositeOperation = "source-over";
  const unit = ph * 0.27;
  const every = ph * 1.06;
  let n = 0;
  for (let top = b.top - 0.02 * ph; top < H; top += every, n++) {
    const a = near(b, top + ph * 0.4) * k;
    const wall = ph * 0.24;
    const splash = ph * 0.2;
    const base = ph * 0.3;
    const y1 = top + wall;
    const y2 = y1 + splash;
    // tiles between them, each a hair lighter or darker than the next
    const tw = unit / 6;
    for (let x = (cx % unit) - unit, i = 0; x < W; x += tw, i++) {
      c.fillStyle = rgba(p.pale, (0.012 + 0.028 * hash(i + n * 91)) * a);
      c.fillRect(x + 0.7 * u, y1, tw - 1.4 * u, splash);
    }
    // the light under the cabinets, brighter where it is passing
    const head = (((t * 0.05 + n * 0.37) % 1.4) - 0.2) * W;
    const run = c.createLinearGradient(head - 0.42 * W, 0, head + 0.42 * W, 0);
    for (const [at, q] of [[0, 0.24], [0.5, 1], [1, 0.24]] as const) run.addColorStop(at, rgba(p.lit, 0.42 * a * q));
    c.fillStyle = run;
    c.fillRect(0, y1, W, 2.2 * u);
    c.globalCompositeOperation = "lighter";
    c.save();
    c.translate(head, y1);
    c.scale(2.6, 1);
    c.beginPath();
    c.rect(-ph, 0, 2 * ph, splash);
    c.clip();
    glow(c, 0, 0, splash * 1.15, p.glow, 0.22 * a);
    c.restore();
    c.globalCompositeOperation = "source-over";
    // the units, wall and base, in one path each
    c.fillStyle = rgba(front, 0.13 * a);
    c.fillRect(0, y2 + 5 * u, W, base);
    c.fillStyle = rgba(p.metal ?? p.lit, 0.07 * a);
    c.fillRect(0, top, W, wall);
    c.fillStyle = rgba(p.line, 0.14 * a);
    c.fillRect(0, y2, W, 5 * u);
    c.strokeStyle = rgba(p.line, 0.13 * a);
    c.lineWidth = Math.max(1, u);
    c.beginPath();
    for (let x = (cx % unit) - unit, i = 0; x < W + unit; x += unit, i++) {
      c.rect(x + 1.5 * u, top, unit - 3 * u, wall - 1.5 * u);
      c.rect(x + 1.5 * u, y2 + 7 * u, unit - 3 * u, base - 4 * u);
      const kind = Math.floor(hash(i * 3 + n * 17) * 3);
      if (kind === 0) for (const f of [0.28, 0.62]) c.rect(x + 1.5 * u, y2 + 7 * u + base * f, unit - 3 * u, 0.01);
      else if (kind === 1) c.rect(x + unit / 2, y2 + 7 * u, 0.01, base - 4 * u);
      if (kind === 2) c.rect(x + unit / 2, top, 0.01, wall);
    }
    c.stroke();
  }
}

/** How many flutes of the walnut wall are painted before they repeat. */
const FLUTES = 6;
let walnutWall: { key: string; tile: HTMLCanvasElement } | null = null;

/**
 * Handover Day's fluted wall: the wood's faint warmth on each crest and the shade between them, sinking into the
 * dark at its foot. Six flutes, no two alike, painted once for each size of page and laid as a pattern.
 */
function walnutTile(flute: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null; // the tests draw with no page
  const key = `${flute}x${h}`;
  if (walnutWall?.key === key) return walnutWall.tile;
  const tile = document.createElement("canvas");
  tile.width = flute * FLUTES;
  tile.height = h;
  const c = tile.getContext("2d");
  if (!c) return null;
  const shade: Rgb = [5, 2, 1];
  for (let i = 0; i < FLUTES; i++) {
    const g = c.createLinearGradient(i * flute, 0, (i + 1) * flute, 0);
    const lean = 0.1 * (hash(i + 5) - 0.5);
    g.addColorStop(0, rgba(shade, 0.44));
    g.addColorStop(0.2 + lean, rgba(shade, 0.18));
    g.addColorStop(0.48 + lean, rgba(WALNUT, 0.13 + 0.07 * hash(i + 31)));
    g.addColorStop(0.8 + lean, rgba(shade, 0.2));
    g.addColorStop(1, rgba(shade, 0.44));
    c.fillStyle = g;
    c.fillRect(i * flute, 0, flute, h);
  }
  const down = c.createLinearGradient(0, 0, 0, h);
  for (const [at, q] of [[0, 1], [0.45, 0.72], [1, 0]] as const) down.addColorStop(at, `rgba(0,0,0,${q})`);
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = down;
  c.fillRect(0, 0, tile.width, h);
  walnutWall = { key, tile };
  return tile;
}

/**
 * Handover Day: the finished room, very faint. Three spots rake down a fluted walnut wall from the ceiling and
 * slowly breathe, the floor lamp warms it low on one side, and across from it lies the last of the window's dusk.
 * The flutes are shade over that light, so they show where it falls and hardly anywhere else.
 */
function handover(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  const p = paletteOf("handover");
  c.globalCompositeOperation = "lighter";
  // a lamp's light on the wall: thrown down from it (or up, `dir` -1), brightest beside it and opening as it goes
  const rake = (x: number, y: number, rx: number, ry: number, dir: 1 | -1, rgb: Rgb, a: number) => {
    c.save();
    c.translate(x, y + dir * ry * 0.9);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, -0.72 * dir, 0.07, 0, 0, 1);
    for (const [at, q] of [[0, 0.88], [0.3, 0.56], [0.62, 0.27], [0.88, 0.09], [1, 0]] as const) g.addColorStop(at, rgba(rgb, a * q * k));
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  const wood = mix(p.lit, WALNUT, 0.6);
  const wide = Math.min(0.16 * W, 0.36 * ph);
  for (let i = 0; i < 3; i++) rake(W * (0.17 + 0.33 * i), 6 * u, wide, 0.62 * (b.top + 0.55 * ph), 1, wood, 0.33 + 0.045 * Math.sin(t * 0.42 + i * 2.1));
  const lamp = 0.24 + 0.014 * Math.sin(t * 0.7);
  const shade = b.bottom - 0.06 * ph;
  rake(0.03 * W, shade - 0.07 * ph, 0.4 * ph, 0.46 * ph, -1, p.glow, lamp);
  rake(0.03 * W, shade + 0.07 * ph, 0.44 * ph, 0.4 * ph, 1, p.glow, lamp * 0.9);
  oval(c, W, b.top + 0.3 * ph, 0.42 * ph, 0.85 * ph, DUSK, 0.15 * k);
  c.globalCompositeOperation = "source-over";
  const flute = Math.max(6, Math.round(19 * u));
  const foot = Math.round(Math.min(H, b.bottom + 1.8 * ph));
  const tile = walnutTile(flute, foot);
  const wall = tile && c.createPattern(tile, "repeat");
  if (!wall) return;
  // the flutes are set out from the preview's middle
  const from = Math.round(cx % (flute * FLUTES));
  c.translate(from, 0);
  c.globalAlpha = k;
  c.fillStyle = wall;
  c.fillRect(-from, 0, W, foot);
}

/** Six, Seven: a 6 and a 7 at the page's sides, on one cord over a pulley: as one comes down the other goes up. */
function sixseven(b: Box, k: number) {
  const { c, u, cx, ph, W, t } = b;
  const p = paletteOf("sixseven");
  const metal = p.metal ?? p.lit;
  // it rests at each end, then goes over
  const s = Math.sin(t * 0.42);
  const tip = clamp(s * 2.4, -1, 1) * 0.5;
  const top = b.top - ph * 0.055;
  const [lx, rx] = [W * 0.07, W * 0.93];
  c.lineWidth = Math.max(1, 1.2 * u);
  c.strokeStyle = rgba(metal, 0.2 * k);
  c.beginPath();
  c.moveTo(lx, top);
  c.lineTo(rx, top);
  c.stroke();
  // the wheel over the film, turning as the cord runs
  c.save();
  c.translate(cx, top);
  c.rotate(tip * 5);
  const R = ph * 0.05;
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  for (let i = 0; i < 6; i++) {
    c.moveTo(0, 0);
    c.lineTo(Math.cos((i / 6) * TAU) * R, Math.sin((i / 6) * TAU) * R);
  }
  c.stroke();
  c.restore();
  c.textAlign = "center";
  c.textBaseline = "top";
  c.font = `700 ${ph * 0.34}px "Bodoni Moda", Georgia, serif`;
  for (const [d, x, side] of [["6", lx, -1], ["7", rx, 1]] as const) {
    const y = b.top + ph * (0.34 + side * tip * 0.42);
    const a = near(b, y) * k;
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = rgba(metal, 0.22 * a);
    c.lineWidth = Math.max(1, u);
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x, y);
    c.stroke();
    c.globalCompositeOperation = "lighter";
    glow(c, x, y + ph * 0.16, ph * 0.34, p.lit, (0.07 + 0.06 * (0.5 + side * tip)) * a);
    c.fillStyle = rgba(p.lit, 0.13 * a);
    c.fillText(d, x, y);
  }
}

/** A Year in Rooms: picture frames inside picture frames, coming slowly out of the film toward us. */
function yearrooms(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  const p = paletteOf("yearrooms");
  const metal = p.metal ?? p.lit;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.9, p.edge, 0.08 * k);
  const reach = Math.hypot(W, H);
  const along = (t * 0.045) % 1;
  for (let i = 0; i < 7; i++) {
    const n = i + along;
    const half = ph * 0.3 * Math.pow(1.55, n);
    if (half * 0.6 > reach) break;
    // each comes in from nothing behind the film, and is gone before it is the size of the page
    const a = 0.2 * clamp01(n) * clamp01((6.4 - n) / 3) * k;
    const [w, h] = [half * 0.92, half];
    c.strokeStyle = rgba(metal, a);
    c.lineWidth = Math.max(1, 1.4 * u);
    c.strokeRect(cx - w, cy - h, 2 * w, 2 * h);
    c.strokeStyle = rgba(p.pale, a * 0.5);
    c.lineWidth = Math.max(1, 0.8 * u);
    const m = half * 0.07;
    c.strokeRect(cx - w + m, cy - h + m, 2 * (w - m), 2 * (h - m));
  }
}

/** The tin of ultramarine. */
const PAINT: Rgb = [84, 116, 255];

/** Colour Drench: a roller working its way across the wall, each stroke wet and then dry. */
function drench(b: Box, k: number) {
  const { c, u, ph, W, H, t } = b;
  const w = ph * 0.2;
  const n = Math.ceil(W / w);
  const each = 2.6;
  const all = n + 3;
  const now = (t / each + 2.4) % all;
  const deep = Math.min(H, b.bottom + ph * 1.1);
  for (let i = 0; i < n; i++) {
    const age = now - i;
    if (age <= 0) continue;
    const done = clamp01(age);
    const down = i % 2 === 0;
    const y = (down ? done : 1 - done) * deep;
    const x = i * w;
    const dry = clamp01((age - 1) / 4);
    const gone = clamp01(all - now);
    const g = c.createLinearGradient(x, 0, x + w, 0);
    const a = (0.13 - 0.07 * dry) * gone * k;
    g.addColorStop(0, rgba(PAINT, a * 0.4));
    g.addColorStop(0.14, rgba(PAINT, a * 1.5));
    g.addColorStop(0.5, rgba(PAINT, a * 0.8));
    g.addColorStop(0.88, rgba(PAINT, a * 1.4));
    g.addColorStop(1, rgba(PAINT, a * 0.3));
    c.globalCompositeOperation = "lighter";
    c.fillStyle = g;
    // it runs thin toward its foot
    const [y0, y1] = down ? [0, y] : [y, deep];
    for (let s = 0; s < 8; s++) {
      const [s0, s1] = [Math.max(y0, (s * deep) / 8), Math.min(y1, ((s + 1) * deep) / 8)];
      if (s1 <= s0) continue;
      c.globalAlpha = 1 - s / 8;
      c.fillRect(x, s0, w, s1 - s0);
    }
    c.globalAlpha = 1;
    if (done < 1) {
      c.globalCompositeOperation = "source-over";
      c.fillStyle = rgba(PAINT, 0.32 * near(b, y) * k);
      roundRect(c, x + w * 0.06, y - 11 * u, w * 0.88, 22 * u, 7 * u);
      c.fill();
    }
  }
}

/** The colours of the five styles' walls, sofas and floors. */
const STRIPS: readonly Rgb[] = [
  [214, 180, 138],
  [44, 132, 110],
  [63, 128, 196],
  [243, 154, 180],
  [190, 74, 62],
  [232, 171, 78],
];

/** Mix & Match: the page cut in three, each strip sliding its own way through the styles and clicking into a stop. */
function mixmatch(b: Box, k: number) {
  const { c, u, ph, W, t } = b;
  const cell = ph * 0.52;
  const n = Math.ceil(W / cell) + 2;
  for (let r = 0; r < 3; r++) {
    const y0 = b.top + ph * (r / 3) + 3 * u;
    const h = ph / 3 - 6 * u;
    const beat = t / 3.2 + r / 3;
    const step = Math.floor(beat);
    const f = clamp01((beat - step) * 5);
    const slide = step + f * f * (3 - 2 * f);
    const d = r % 2 ? -1 : 1;
    const off = (((slide * d) % 1) + 1) % 1;
    const first = Math.floor(slide * d);
    for (let i = -1; i < n; i++) {
      const at = (((i - first + r * 2) % STRIPS.length) + STRIPS.length) % STRIPS.length;
      const x = (i + off) * cell;
      const a = near(b, y0) * k;
      c.fillStyle = rgba(STRIPS[at]!, 0.085 * a);
      c.fillRect(x + 2 * u, y0, cell - 4 * u, h);
      // what the strip is of: a lamp, a picture, a sofa
      c.fillStyle = rgba(STRIPS[(at + 3) % STRIPS.length]!, 0.15 * a);
      const mx = x + cell / 2;
      c.beginPath();
      if (r === 0) {
        c.rect(mx - u, y0, 2 * u, h * 0.34);
        c.moveTo(mx - h * 0.3, y0 + h * 0.66);
        c.arc(mx, y0 + h * 0.66, h * 0.3, Math.PI, TAU);
      } else if (r === 1) {
        c.rect(mx - h * 0.27, y0 + h * 0.14, h * 0.54, h * 0.7);
      } else {
        c.rect(mx - cell * 0.32, y0 + h * 0.3, cell * 0.64, h * 0.26);
        c.rect(mx - cell * 0.4, y0 + h * 0.48, cell * 0.8, h * 0.3);
      }
      c.fill();
    }
  }
}

/** The Full House: a street of houses drawn in section round the preview, their rooms lit here and there. */
function milestones(b: Box, k: number) {
  const { c, u, cx, ph, W, t } = b;
  const pal = paletteOf("milestones");
  const lit = pal.lit;
  const street = b.bottom - 4 * u;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, street - 0.3 * ph, 0.95 * ph, pal.edge, 0.07 * k);
  c.globalCompositeOperation = "source-over";
  c.lineJoin = "round";
  // the houses stand back from the preview, and run on to both edges of the page
  const rand = mulberry32(2214);
  for (const side of [-1, 1]) {
    let x = cx + side * 0.34 * ph;
    for (let n = 0; n < 14 && x > -80 * u && x < W + 80 * u; n++) {
      const w = (58 + rand() * 46) * u;
      const floors = 1 + Math.floor(rand() * 3);
      const storey = 34 * u;
      const h = floors * storey;
      const x0 = side > 0 ? x : x - w;
      const cols = w > 84 * u ? 2 : 1;
      // fainter further off, where the form's words may stand
      const a = k * (n === 0 ? 0.5 : 1) * (1 - 0.7 * clamp01((Math.abs(x - cx) - 0.6 * ph) / ph));
      for (let f = 0; f < floors; f++) {
        for (let col = 0; col < cols; col++) {
          const s = rand();
          const rw = w / cols;
          const rx = x0 + col * rw;
          const ry = street - (f + 1) * storey;
          const on = s < 0.62 ? 0.55 + 0.45 * Math.sin(t * (0.16 + s * 0.3) + s * 40) : 0;
          if (on > 0.02) {
            const g = c.createLinearGradient(0, ry, 0, ry + storey);
            g.addColorStop(0, rgba(lit, 0.22 * on * a));
            g.addColorStop(1, rgba(pal.edge, 0.08 * on * a));
            c.fillStyle = g;
            c.fillRect(rx + 1.5 * u, ry + 1.5 * u, rw - 3 * u, storey - 3 * u);
            c.fillStyle = rgba(lit, 0.5 * on * a);
            c.fillRect(rx + rw * (0.3 + 0.4 * s) - 2 * u, ry + 4 * u, 4 * u, 3 * u);
          }
          c.strokeStyle = rgba(pal.line, 0.2 * a);
          c.lineWidth = 1.2 * u;
          c.strokeRect(rx, ry, rw, storey);
        }
      }
      // a flat roof with its tank, or a pitched one
      c.strokeStyle = rgba(pal.line, 0.24 * a);
      c.beginPath();
      if (rand() < 0.45) {
        c.moveTo(x0 - 4 * u, street - h);
        c.lineTo(x0 + w / 2, street - h - 0.24 * w);
        c.lineTo(x0 + w + 4 * u, street - h);
      } else {
        c.rect(x0 + 0.14 * w, street - h - 11 * u, 13 * u, 9 * u);
        c.moveTo(x0 - 3 * u, street - h);
        c.lineTo(x0 + w + 3 * u, street - h);
      }
      c.stroke();
      x += side * (w + (8 + rand() * 20) * u);
    }
  }
  // the ground line, and the earth hatched beneath it
  const run = c.createLinearGradient(cx - 1.6 * ph, 0, cx + 1.6 * ph, 0);
  run.addColorStop(0, rgba(pal.line, 0.06 * k));
  run.addColorStop(0.5, rgba(pal.line, 0.26 * k));
  run.addColorStop(1, rgba(pal.line, 0.06 * k));
  c.strokeStyle = run;
  c.lineWidth = 1.6 * u;
  c.beginPath();
  c.moveTo(0, street);
  c.lineTo(W, street);
  c.stroke();
  c.lineWidth = u;
  c.strokeStyle = rgba(pal.line, 0.08 * k);
  c.beginPath();
  for (let x = Math.max(0, cx - 0.9 * ph); x < Math.min(W, cx + 0.9 * ph) + 12 * u; x += 11 * u) {
    c.moveTo(x, street + 2 * u);
    c.lineTo(x - 9 * u, street + 11 * u);
  }
  c.stroke();
}

const SCENES: Record<FilmStyleId, (b: Box, k: number) => void> = {
  drawing,
  threshold,
  pendant,
  plaster: limePlaster,
  inlay,
  courtyard,
  board,
  table,
  fluted,
  stairs,
  sketch,
  plan,
  fandeck,
  model,
  shelf,
  reveal,
  measure,
  kitchen,
  handover,
  sixseven,
  yearrooms,
  drench,
  mixmatch,
  milestones,
  mandala,
  toast,
  doors,
  windows,
  lanterns,
  stars: constellation,
  crown,
  calendar,
  gift,
  moon,
};

/** The look the studio's backdrop asks for: the night, dressed for one film style. Never saved. */
export const NIGHT_LOOK = "sky:night";
export const nightLook = (style: FilmStyleId) => `${NIGHT_LOOK}:${style}`;
export const isNightLook = (look: string | undefined) => look === NIGHT_LOOK || Boolean(look?.startsWith(`${NIGHT_LOOK}:`));
export function nightStyleOf(look: string | undefined): FilmStyleId {
  const id = look?.slice(NIGHT_LOOK.length + 1) ?? "";
  return isFilmStyleId(id) ? id : "mandala";
}

/** Draw one style's backdrop at strength k (0–1). */
export function drawAmbience(c: CanvasRenderingContext2D, style: FilmStyleId, env: AmbienceEnv, k: number) {
  if (k <= 0.002) return;
  const r = env.region.h > 4 ? env.region : { x: 0, y: 0, w: env.W, h: Math.min(env.H, env.W * 1.2) };
  const b: Box = {
    c,
    u: r.h / 384,
    cx: r.x + r.w / 2,
    cy: r.y + r.h / 2,
    ph: r.h,
    top: r.y,
    bottom: r.y + r.h,
    right: r.x + r.w,
    W: env.W,
    H: env.H,
    t: env.t,
  };
  c.save();
  SCENES[style](b, k);
  c.restore();
}
