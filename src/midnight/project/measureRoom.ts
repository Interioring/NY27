/**
 * The site of "2027 mm" (./measure.ts): a niche in a wall, painted once each in the three states
 * the film shows it in. "raw" is skimmed plaster under a work light, with the electrician's chase
 * and the designer's pencil on it; "dim" is the same niche finished in plum limewash, its cove
 * still off; "lit" is that with the cove on. The light is multiplied in here, inside the
 * textures, so a frame only draws them back.
 *
 * The niche is in one-point perspective: a line that lies on its back wall is the front wall's
 * line drawn K of the way out from the eye (VX, VY).
 */
import { FONT_HAND, TAU, W, css, edges, glow, hGrad, layer, lerp, mulberry32, poly, pool, rgba, vGrad, type Colour, type Pt, type RoomEnv } from "./kit.ts";

type C = CanvasRenderingContext2D;

/** The opening in the wall's face, and the eye. */
export const L = 150;
export const R = 930;
export const T = 176;
export const B = 1062;
export const VX = 540;
export const VY = 600;
/** How much smaller the back wall is drawn than the front. */
export const K = 712 / 780;
export const deep = (y: number) => VY + (y - VY) * K;
/** The back wall. */
export const BL = VX + (L - VX) * K;
export const BR = VX + (R - VX) * K;
export const BT = deep(T);
export const BB = deep(B);

/** The textures' top, above the frame for tall screens, and the line the floor has melted by. */
const TOP = -260;
const FOOT = 1150;
const TALL = FOOT - TOP;
/** How far the wall runs past the frame on a wide screen before it is lost in the dark. */
const SIDE = 900;

export type State = "raw" | "dim" | "lit";

/** Soft things painted a fifth of their size on a sheet of their own, then stretched over the wall: a tenth of the time. */
function soft(c: C, x: number, y: number, w: number, h: number, paint: (q: C) => void) {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w / 5);
  cv.height = Math.ceil(h / 5);
  const q = cv.getContext("2d", { willReadFrequently: true });
  if (!q) return;
  q.scale(cv.width / w, cv.height / h);
  q.translate(-x, -y);
  paint(q);
  c.drawImage(cv, x, y, w, h);
}

/** Plaster's grain: one small seeded tile of light and dark specks, laid over the texture pixel for pixel (a pass over every pixel took a third of the painting). */
function speckle(c: C, amount: number, seed: number) {
  const n = 192;
  const cv = document.createElement("canvas");
  cv.width = n;
  cv.height = n;
  const q = cv.getContext("2d", { willReadFrequently: true });
  if (!q) return;
  const img = q.getImageData(0, 0, n, n);
  const d = img.data;
  const r = mulberry32(seed);
  for (let i = 0; i < d.length; i += 4) {
    const k = r() - 0.5;
    d[i] = d[i + 1] = d[i + 2] = k > 0 ? 255 : 0;
    d[i + 3] = Math.abs(k) * amount;
  }
  q.putImageData(img, 0, 0);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (let y = 0; y < c.canvas.height; y += n) for (let x = 0; x < c.canvas.width; x += n) c.drawImage(cv, x, y);
  c.restore();
}

/** One soft smear, long and tilted: a cloud in the plaster. */
function smear(c: C, x: number, y: number, w: number, h: number, tilt: number, col: Colour, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(1, h / w);
  glow(c, 0, 0, w, col, a);
  c.restore();
}

/**
 * The outer wall's skin over [u0, u1], measured out from the niche's middle. It is the same on
 * both sides, so the wall beyond the frame (one texture, mirrored for the left) meets it exactly.
 */
function skin(c: C, u0: number, u1: number, fine: boolean, both: boolean) {
  const r = mulberry32(11);
  c.fillStyle = vGrad(c, TOP, B, fine ? [[0, "#897b76"], [1, "#8f8078"]] : [[0, "#aaa59d"], [1, "#928c84"]]);
  c.fillRect(VX - u1, TOP, 2 * u1, FOOT - TOP);
  const sides = both ? [1, -1] : [1];
  const reach = VX + SIDE;
  const left = both ? VX - u1 : VX + u0;
  soft(c, left, TOP, both ? 2 * u1 : u1 - u0, B - TOP, (q) => {
    for (let i = 0; i < 170; i++) {
      const u = r() * reach;
      const y = lerp(TOP, B, r());
      const w = 60 + r() * 150;
      const h = w * (0.2 + r() * 0.34);
      const tilt = (r() - 0.5) * 0.9;
      const light = r() < 0.6;
      const a = (fine ? 0.17 : 0.22) * (0.4 + r() * 0.6);
      if (u + w < u0 || u - w > u1 || (u + w < VX - L && y - w > T && y + w < B)) continue;
      for (const d of sides) smear(q, VX + d * u, y, w, h, d * tilt, light ? (fine ? "#d9c4b8" : "#ece6da") : fine ? "#51423f" : "#4c463f", a);
    }
  });
  if (fine) return;
  // the trowel: long shallow arcs, each leaving a ridge along one edge
  c.lineCap = "round";
  for (let i = 0; i < 74; i++) {
    const u = r() * reach;
    const y = lerp(TOP, B, r());
    const rad = 200 + r() * 340;
    const a0 = r() * TAU;
    const sweep = (90 + r() * 200) / rad;
    const wide = 22 + r() * 44;
    const a = 0.03 + r() * 0.05;
    // none across the middle, where the two halves would mirror each other
    if (u - rad - 60 > u1 || u + rad + 60 < u0 || (both && u < 420)) continue;
    for (const d of sides) {
      const [from, to] = d > 0 ? [a0, a0 + sweep] : [Math.PI - a0 - sweep, Math.PI - a0];
      trowel(c, VX + d * u, y, rad, from, to, wide, a);
    }
  }
}

function trowel(c: C, x: number, y: number, rad: number, a0: number, a1: number, wide: number, a: number) {
  c.strokeStyle = rgba("#fffaf0", a);
  c.lineWidth = wide;
  c.beginPath();
  c.arc(x, y, rad, a0, a1);
  c.stroke();
  c.lineWidth = 1.6;
  c.strokeStyle = rgba("#2f2a26", a * 1.5);
  c.beginPath();
  c.arc(x, y, rad + wide / 2, a0, a1);
  c.stroke();
  c.strokeStyle = rgba("#ffffff", a * 1.6);
  c.beginPath();
  c.arc(x, y, rad + wide / 2 - 1.8, a0 + 0.02, a1 - 0.03);
  c.stroke();
}

/** A hairline crack: a wandering dark thread with a lit lip under it. */
function crack(c: C, x: number, y: number, dir: number, len: number, seed: number) {
  const r = mulberry32(seed);
  const pts: Array<[number, number]> = [[x, y]];
  for (let d = 0; d < len; d += 9) {
    dir += (r() - 0.5) * 0.9;
    x += Math.cos(dir) * 9;
    y += Math.sin(dir) * 9;
    pts.push([x, y]);
  }
  for (const [o, col, w] of [[1.4, "rgba(255,250,240,.32)", 1.2], [0, "rgba(38,30,30,.62)", 1.5]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    poly(c, pts.map(([a, b]) => [a + o, b + o]));
    c.stroke();
  }
}

/** A chase cut for the electrician's conduit, down to a box in the wall with its wires out. */
function chase(c: C, x: number, y0: number, y1: number, seed: number) {
  const r = mulberry32(seed);
  // the cut: broken edges, dark brick and mortar inside
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let y = y0; y <= y1 + 8; y += 9) {
    left.push([x - 15 - r() * 5, y]);
    right.push([x + 15 + r() * 5, y]);
  }
  c.beginPath();
  poly(c, [...left, ...right.reverse()], true);
  c.fillStyle = "#6a5f59";
  c.fill();
  c.save();
  c.clip();
  for (let y = y0; y < y1; y += 24) {
    c.fillStyle = r() < 0.5 ? "#7d6258" : "#735a50";
    c.fillRect(x - 24, y + 2, 48, 20);
  }
  c.fillStyle = hGrad(c, x - 20, x + 20, [[0, "rgba(16,8,8,.75)"], [0.35, "rgba(16,8,8,.12)"], [1, "rgba(255,240,220,.12)"]]);
  c.fillRect(x - 24, y0, 48, y1 - y0 + 12);
  c.restore();
  c.strokeStyle = "rgba(255,250,240,.4)";
  c.lineWidth = 1.4;
  c.beginPath();
  poly(c, right);
  c.stroke();
  // the corrugated conduit, held by two dabs of mortar
  c.fillStyle = hGrad(c, x - 8, x + 8, [[0, "#4f4d52"], [0.32, "#d9d6d4"], [0.6, "#aeabad"], [1, "#4a484d"]]);
  c.fillRect(x - 8, y0, 16, y1 - y0);
  for (let y = y1 - 46; y > y0; y -= 170) {
    c.fillStyle = hGrad(c, x - 10, x + 10, [[0, "#454348"], [0.32, "#e6e3e0"], [1, "#4a484d"]]);
    c.fillRect(x - 10, y, 20, 24);
    c.fillStyle = "rgba(20,12,16,.5)";
    c.fillRect(x - 10, y + 24, 20, 2);
  }
  for (const k of [0.3, 0.8]) {
    c.fillStyle = "#a39c93";
    c.beginPath();
    c.ellipse(x + 1, lerp(y0, y1, k), 21, 9, 0.2, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,250,240,.28)";
    c.beginPath();
    c.ellipse(x - 2, lerp(y0, y1, k) - 3, 13, 3, 0.2, 0, TAU);
    c.fill();
  }
  // the box, set a little proud of true, and its wires
  c.fillStyle = "rgba(20,12,12,.5)";
  c.fillRect(x - 31, y1 - 2, 66, 62);
  c.fillStyle = "#8b8b8e";
  c.fillRect(x - 29, y1 - 2, 58, 58);
  c.fillStyle = vGrad(c, y1, y1 + 54, [[0, "#1b1a1d"], [1, "#3a393d"]]);
  c.fillRect(x - 25, y1 + 2, 50, 50);
  c.fillStyle = "#a7a7ab";
  for (const q of [-19, 19]) c.fillRect(x + q - 3, y1 + 24, 6, 6);
  c.lineCap = "round";
  for (const [q, col, bx, by] of [[-9, "#c8372a", -20, 70], [0, "#2f7f4c", 2, 82], [9, "#e0a020", 17, 66]] as const) {
    c.lineWidth = 4;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x + q, y1 + 14);
    c.bezierCurveTo(x + q * 1.6, y1 + 40, x + bx * 1.5, y1 + 44, x + bx, y1 + by);
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#e9a868";
    c.beginPath();
    c.moveTo(x + bx, y1 + by);
    c.lineTo(x + bx - q * 0.2, y1 + by + 9);
    c.stroke();
  }
}

/** The switch the electrician's second box becomes. */
function switchPlate(c: C, x: number, y: number) {
  c.fillStyle = "rgba(20,10,14,.5)";
  c.fillRect(x - 27, y - 24, 58, 58);
  c.fillStyle = vGrad(c, y - 29, y + 29, [[0, "#e9d2a4"], [0.5, "#c39b58"], [1, "#8f6a34"]]);
  c.fillRect(x - 29, y - 29, 58, 58);
  for (const q of [-13, 13]) {
    c.fillStyle = vGrad(c, y - 18, y + 18, [[0, "#a37a40"], [0.5, "#d9b878"], [1, "#efd9ab"]]);
    c.fillRect(x + q - 10, y - 18, 20, 36);
    c.fillStyle = "rgba(60,34,10,.7)";
    c.fillRect(x + q - 10, y + 17, 20, 2);
  }
}

/** Multiplies what is painted by the light that falls on it: a small map, stretched soft. Keep each sum under 255, or its red clips first and the light turns green. */
function relight(c: C, x: number, w: number, amb: Colour, lights: ReadonlyArray<readonly [number, number, number, number, Colour, number]>) {
  const m = document.createElement("canvas");
  m.width = Math.ceil(w / 5);
  m.height = Math.ceil(TALL / 5);
  const q = m.getContext("2d", { willReadFrequently: true });
  if (!q) return;
  q.scale(m.width / w, m.height / TALL);
  q.translate(-x, -TOP);
  q.fillStyle = css(amb);
  q.fillRect(x, TOP, w, TALL);
  q.globalCompositeOperation = "lighter";
  for (const [lx, ly, rx, ry, col, a] of lights) pool(q, lx, ly, rx, ry, col, a);
  c.save();
  c.globalCompositeOperation = "multiply";
  c.drawImage(m, x, TOP, w, TALL);
  c.restore();
}

const LIGHT: Record<State, { amb: Colour; lights: ReadonlyArray<readonly [number, number, number, number, Colour, number]> }> = {
  // a work light on the floor behind us, the site cold round it
  raw: { amb: [150, 146, 164], lights: [[540, 500, 860, 760, "#fff0dc", 0.38], [540, 960, 600, 300, "#ffe9cc", 0.08]] },
  dim: { amb: [130, 120, 130], lights: [[540, 620, 840, 720, "#ffe9d6", 0.42]] },
  lit: { amb: [124, 111, 112], lights: [[540, 190, 800, 600, "#ffdcae", 0.4], [540, 720, 860, 600, "#ffd9b4", 0.3], [540, 1090, 640, 140, "#ffb868", 0.2]] },
};

/** The niche: head, cheeks, floor and back wall, in the state's finish. */
function niche(c: C, state: State) {
  const raw = state === "raw";
  const r = mulberry32(29);
  c.fillStyle = vGrad(c, T, BT, raw ? [[0, "#77716a"], [1, "#645e58"]] : [[0, "#7a6865"], [1, "#5b4548"]]);
  c.beginPath();
  poly(c, [[L, T], [R, T], [BR, BT], [BL, BT]], true);
  c.fill();
  for (const [a, b, x, y] of [[L, BL, "#857e76", "#6e6861"], [R, BR, "#9b948b", "#7e776f"]] as const) {
    c.beginPath();
    poly(c, [[a, T], [b, BT], [b, BB], [a, B]], true);
    c.fillStyle = raw ? hGrad(c, a, b, [[0, x], [1, y]]) : hGrad(c, a, b, [[0, "#80696a"], [1, "#5c3f49"]]);
    c.fill();
  }
  c.beginPath();
  poly(c, [[L, B], [R, B], [BR, BB], [BL, BB]], true);
  c.fillStyle = raw ? "#5f5850" : "#3b2a28";
  c.fill();
  c.save();
  c.beginPath();
  c.rect(BL, BT, BR - BL, BB - BT);
  c.clip();
  if (raw) {
    c.fillStyle = "#c6beb3";
    c.fillRect(BL, BT, BR - BL, BB - BT);
    soft(c, BL, BT, BR - BL, BB - BT, (q) => {
      for (let i = 0; i < 66; i++) smear(q, lerp(BL, BR, r()), lerp(BT, BB, r()), 60 + r() * 130, 20 + r() * 34, (r() - 0.5) * 1.1, i % 3 ? "#f3ede1" : "#5a534a", (i % 3 ? 0.26 : 0.17) * (0.4 + r() * 0.6));
    });
    for (let i = 0; i < 46; i++) {
      const a0 = r() * TAU;
      const rad = 190 + r() * 320;
      trowel(c, lerp(BL, BR, r()) - Math.cos(a0) * rad, lerp(BT, BB, r()) - Math.sin(a0) * rad, rad, a0, a0 + (90 + r() * 190) / rad, 24 + r() * 50, 0.04 + r() * 0.06);
    }
    // two patches of filler, still damp
    for (const [x, y, w, h, seed] of [[292, 300, 74, 40, 3], [690, 905, 96, 44, 5]] as const) {
      const q = mulberry32(seed);
      c.lineCap = "round";
      for (let i = 0; i < 9; i++) {
        const dy = lerp(-h, h, i / 8);
        const half = w * Math.sqrt(1 - (dy / h) ** 2 * 0.8) * (0.8 + q() * 0.3);
        c.strokeStyle = "rgba(118,108,102,.1)";
        c.lineWidth = 15 + q() * 12;
        c.beginPath();
        c.moveTo(x - half, y + dy + 5);
        c.quadraticCurveTo(x, y + dy - 6, x + half, y + dy + (q() - 0.5) * 8);
        c.stroke();
      }
    }
    crack(c, 214, 214, 1.1, 190, 5);
    crack(c, 262, 1000, -1.25, 150, 8);
    crack(c, 880, 690, 2.6, 130, 13);
  } else {
    // limewash: plum, laid on in short crossed strokes that never quite cover
    c.fillStyle = "#672b48";
    c.fillRect(BL, BT, BR - BL, BB - BT);
    soft(c, BL, BT, BR - BL, BB - BT, (q) => {
      for (let i = 0; i < 54; i++) smear(q, lerp(BL, BR, r()), lerp(BT, BB, r()), 90 + r() * 150, 46 + r() * 70, (r() - 0.5) * 1.4, i % 2 ? "#a4587a" : "#2e0d20", 0.2 * (0.4 + r() * 0.6));
    });
    c.lineCap = "round";
    for (let i = 0; i < 520; i++) {
      const x = lerp(BL, BR, r());
      const y = lerp(BT, BB, r());
      const a = (r() < 0.5 ? 1 : -1) * (0.55 + r() * 0.5);
      const l = 18 + r() * 34;
      c.strokeStyle = r() < 0.55 ? rgba("#d28aa4", 0.03 + r() * 0.05) : rgba("#22081a", 0.04 + r() * 0.06);
      c.lineWidth = 7 + r() * 15;
      c.beginPath();
      c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
      c.quadraticCurveTo(x + 6, y - 5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
  }
  c.restore();
}

/** The corners' shade, and the arrises: a bright bead where the light catches each edge. */
function corners(c: C, state: State) {
  const raw = state === "raw";
  const a = raw ? 0.34 : 0.5;
  const dark = raw ? "#241d20" : "#16050f";
  const band = (x0: number, x1: number) => {
    c.fillStyle = hGrad(c, x0, x1, [[0, rgba(dark, a)], [0.4, rgba(dark, a * 0.32)], [1, rgba(dark, 0)]]);
    c.fillRect(Math.min(x0, x1), BT, Math.abs(x1 - x0), BB - BT);
  };
  band(BL, BL + 70);
  band(BR, BR - 70);
  c.fillStyle = vGrad(c, BB - 70, BB, [[0, rgba(dark, 0)], [1, rgba(dark, a)]]);
  c.fillRect(BL, BB - 70, BR - BL, 70);
  if (state !== "lit") {
    c.fillStyle = vGrad(c, BT, BT + 64, [[0, rgba(dark, a)], [1, rgba(dark, 0)]]);
    c.fillRect(BL, BT, BR - BL, 64);
  }
  c.strokeStyle = rgba(dark, 0.5);
  c.lineWidth = 1.6;
  c.strokeRect(BL, BT, BR - BL, BB - BT);
  // the wall's own shade round the opening, then the corner bead
  c.lineJoin = "miter";
  c.strokeStyle = raw ? "rgba(255,250,240,.5)" : "rgba(255,226,196,.42)";
  c.lineWidth = 2.6;
  c.beginPath();
  poly(c, [[L - 1, B], [L - 1, T - 1], [R + 1, T - 1], [R + 1, B]]);
  c.stroke();
  if (raw) {
    c.strokeStyle = "rgba(40,32,32,.28)";
    c.lineWidth = 1.4;
    c.beginPath();
    poly(c, [[L - 11, B], [L - 11, T - 11], [R + 11, T - 11], [R + 11, B]]);
    c.stroke();
  }
}

/** What the designer has pencilled on the plaster: the piece to come, and rules to letter the year between. */
function pencil(c: C) {
  const ink = "rgba(44,36,40,.62)";
  c.strokeStyle = ink;
  c.lineWidth = 2.4;
  const dash = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 21);
    for (let i = 0; i < n; i++) {
      c.beginPath();
      c.moveTo(lerp(x0, x1, i / n), lerp(y0, y1, i / n));
      c.lineTo(lerp(x0, x1, (i + 0.6) / n), lerp(y0, y1, (i + 0.6) / n));
      c.stroke();
    }
  };
  const [x0, x1, y0, y1] = [BL + 5, BR - 5, 818, 1006];
  dash(x0, y0, x1, y0 + 1);
  dash(x1, y0, x1 - 1, y1);
  dash(x0, y0, x0 + 1, y1);
  dash(x0, y1, x1, y1);
  c.strokeStyle = "rgba(44,36,40,.24)";
  c.lineWidth = 1.5;
  for (const q of [0.25, 0.5, 0.75]) dash(lerp(x0, x1, q), y0 + 6, lerp(x0, x1, q), y1 - 4);
  c.fillStyle = "rgba(44,36,40,.76)";
  c.font = `400 31px ${FONT_HAND}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.save();
  c.translate(336, 906);
  c.rotate(-0.02);
  c.fillText("console,", 0, -4);
  c.fillText("made to fit", 6, 34);
  c.restore();
  c.strokeStyle = "rgba(44,36,40,.2)";
  c.lineWidth = 1.4;
  for (const y of [371, 550]) {
    c.beginPath();
    c.moveTo(BL + 12, y);
    c.lineTo(BR - 12, y + 0.8);
    c.stroke();
  }
}

function floor(c: C, x: number, w: number, raw: boolean) {
  const r = mulberry32(17);
  c.fillStyle = vGrad(c, B, FOOT, raw ? [[0, "#7a7269"], [0.5, "#4b443f"], [1, "#2b2529"]] : [[0, "#6a5149"], [0.45, "#3a2a2b"], [1, "#241d25"]]);
  c.fillRect(x, B, w, FOOT - B);
  c.fillStyle = "rgba(16,8,12,.5)";
  c.fillRect(x, B - 1, w, 2.4);
  c.fillStyle = vGrad(c, B, B + 16, [[0, "rgba(14,8,12,.45)"], [1, "rgba(14,8,12,0)"]]);
  c.fillRect(x, B, w, 16);
  if (!raw) return;
  // crumbs of plaster along the foot of the wall
  for (let i = 0; i < w / 8; i++) {
    const s = 1.4 + r() * r() * 7;
    const px = x + r() * w;
    const py = B + 6 + r() * r() * 56;
    c.fillStyle = "rgba(14,8,12,.45)";
    c.beginPath();
    c.ellipse(px + 1.5, py + s * 0.4, s * 1.2, s * 0.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = r() < 0.5 ? "#c9c1b5" : "#a49c92";
    c.beginPath();
    c.ellipse(px, py, s, s * 0.62, r() * 3, 0, TAU);
    c.fill();
  }
}

/** The floor melts into the page's night below, so the words stay clear; `sides` lets the far wall go too. */
function melt(c: C, x: number, w: number) {
  c.save();
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = vGrad(c, TOP, FOOT, [[0, "rgba(0,0,0,0)"], [0.07, "#000"], [(1078 - TOP) / TALL, "#000"], [(1112 - TOP) / TALL, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]]);
  c.fillRect(x, TOP, w, TALL);
  c.restore();
}

/** The LED cove at the niche's head: a hot line along the back edge, and its light down the limewash. */
function cove(c: C) {
  c.save();
  c.globalCompositeOperation = "lighter";
  c.fillStyle = vGrad(c, BT, BT + 330, [[0, "rgba(255,206,158,.95)"], [0.05, "rgba(255,190,142,.74)"], [0.16, "rgba(255,166,124,.5)"], [0.38, "rgba(240,130,106,.24)"], [0.7, "rgba(214,100,90,.07)"], [1, "rgba(214,100,90,0)"]]);
  c.fillRect(BL, BT, BR - BL, 330);
  // it catches the cheeks and the head
  for (const [a, b] of [[L, BL], [R, BR]] as const) {
    c.beginPath();
    poly(c, [[a, T], [b, BT], [b, BT + 380], [a, T + 380]], true);
    c.fillStyle = vGrad(c, T, T + 380, [[0, "rgba(255,190,130,.4)"], [0.3, "rgba(255,170,120,.2)"], [1, "rgba(255,160,110,0)"]]);
    c.fill();
  }
  c.beginPath();
  poly(c, [[L, T], [R, T], [BR, BT], [BL, BT]], true);
  c.fillStyle = vGrad(c, T, BT, [[0, "rgba(255,196,130,.1)"], [1, "rgba(255,208,150,.5)"]]);
  c.fill();
  c.fillStyle = vGrad(c, BT - 9, BT + 13, [[0, "rgba(255,214,160,0)"], [0.36, "rgba(255,226,180,.6)"], [0.44, "rgba(255,246,226,1)"], [0.56, "rgba(255,226,180,.6)"], [1, "rgba(255,206,150,0)"]]);
  c.fillRect(BL, BT - 9, BR - BL, 22);
  c.restore();
}

/** The bare wall round the opening, and the site's floor: a texture of its own, so no one step of the warm-up is long. */
export const siteLayer = () =>
  layer(
    "measure:site",
    W,
    TALL,
    (c) => {
      c.translate(0, -TOP);
      skin(c, 0, VX, false, true);
      floor(c, 0, W, true);
      // the trowel over the head of the opening, where the skin leaves it out
      const r = mulberry32(47);
      c.lineCap = "round";
      for (let i = 0; i < 16; i++) {
        const a0 = r() * TAU;
        const rad = 180 + r() * 300;
        trowel(c, lerp(200, 880, r()) - Math.cos(a0) * rad, lerp(TOP, 150, r()) - Math.sin(a0) * rad, rad, a0, a0 + (90 + r() * 170) / rad, 24 + r() * 46, 0.035 + r() * 0.05);
      }
      crack(c, 60, 250, 1.9, 220, 21);
      crack(c, 1012, 420, 1.4, 190, 27);
      crack(c, 420, 40, 0.4, 260, 31);
      chase(c, 84, TOP, 566, 4);
    },
    0.7,
  );

function paintRoom(c: C, state: State) {
  const raw = state === "raw";
  c.translate(0, -TOP);
  if (raw) c.drawImage(siteLayer(), 0, TOP, W, TALL);
  else {
    skin(c, 0, VX, true, true);
    floor(c, 0, W, false);
    switchPlate(c, 84, 594);
  }
  niche(c, state);
  if (raw) {
    chase(c, 836, BT, 318, 6);
    pencil(c);
  }
  corners(c, state);
  relight(c, 0, W, LIGHT[state].amb, LIGHT[state].lights);
  if (state === "lit") cove(c);
  speckle(c, raw ? 30 : 20, 5);
  melt(c, 0, W);
}

/** The room in one of its states, over the frame. */
export const roomLayer = (state: State) => layer(`measure:${state}`, W, TALL, (c) => paintRoom(c, state), 0.7);

const STATES: readonly State[] = ["raw", "dim", "lit"];
/** The clear gap between the states on the side wall's sheet, so none bleeds into the next. */
const GAP = 24;
/** The wall past the frame's right edge in each state, side by side (the left is its mirror). */
export const sideLayer = () =>
  layer(
    "measure:side",
    (SIDE + GAP) * 3,
    TALL,
    (c) => {
      for (const [i, state] of STATES.entries()) {
        c.save();
        c.beginPath();
        c.rect(i * (SIDE + GAP), 0, SIDE, TALL);
        c.clip();
        c.translate(i * (SIDE + GAP) - W, -TOP);
        skin(c, VX, VX + SIDE, i > 0, false);
        floor(c, W, SIDE, i === 0);
        relight(c, W, SIDE, LIGHT[state].amb, LIGHT[state].lights);
        melt(c, W, SIDE);
        c.globalCompositeOperation = "destination-in";
        c.fillStyle = hGrad(c, W, W + SIDE, [[0, "#000"], [0.16, "#000"], [0.6, "rgba(0,0,0,.4)"], [1, "rgba(0,0,0,0)"]]);
        c.fillRect(W, TOP, SIDE, TALL);
        c.restore();
      }
    },
    0.36,
  );

/**
 * Lays a state's room, the whole of it or only the band y0 to y1 (the wipe at midnight), with the
 * wall beyond the frame where the canvas is wider.
 */
export function layRoom(env: RoomEnv, state: State, a = 1, y0 = TOP, y1 = FOOT) {
  const { c } = env;
  y0 = Math.max(TOP, y0);
  y1 = Math.min(FOOT, y1);
  if (a <= 0 || y1 - y0 < 1) return;
  const e = edges(env);
  const cv = roomLayer(state);
  const k = cv.height / TALL;
  c.save();
  c.globalAlpha *= a;
  if (e.left < -1 || e.right > W + 1) {
    const side = sideLayer();
    const q = side.height / TALL;
    const sx = STATES.indexOf(state) * (SIDE + GAP) * q;
    const sheet = () => c.drawImage(side, sx + 1, (y0 - TOP) * q, SIDE * q - 5, (y1 - y0) * q, W - 1, y0, SIDE - 14, y1 - y0);
    sheet();
    c.save();
    c.translate(W, 0);
    c.scale(-1, 1);
    sheet();
    c.restore();
  }
  c.drawImage(cv, 0, (y0 - TOP) * k, cv.width, (y1 - y0) * k, 0, y0, W, y1 - y0);
  c.restore();
}
